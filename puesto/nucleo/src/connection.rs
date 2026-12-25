use std::{
    net::{TcpStream, ToSocketAddrs},
    sync::{Arc, Mutex},
    thread,
    time::{Duration, Instant},
};

use tungstenite::{Message as Frame, WebSocket};

use crate::{
    config::{ConfigFile, Link},
    pin::{PinAttempts, PinLock},
    protocol::{Greeting, Message, SessionState},
    station::{Station, StationView},
};

const DEFAULT_PORT: u16 = 4101;
const CONNECT_LIMIT: Duration = Duration::from_secs(4);
const SILENCE_LIMIT: Duration = Duration::from_secs(15);
const RETRY: Duration = Duration::from_secs(2);

struct Shared {
    station: Station,
    link: Option<Link>,
    attempts: PinAttempts,
}

#[derive(Clone)]
pub struct Client {
    shared: Arc<Mutex<Shared>>,
    config: Arc<ConfigFile>,
}

enum Outcome {
    Lost,
    Rejected,
}

impl Client {
    pub fn start(config: ConfigFile) -> Self {
        let link = config.load();
        let mut station = Station::default();
        if let Some(link) = &link {
            station.link(&link.station_name);
        }
        let client = Self {
            shared: Arc::new(Mutex::new(Shared { station, link, attempts: PinAttempts::default() })),
            config: Arc::new(config),
        };
        let worker = client.clone();
        thread::spawn(move || worker.keep_connected());
        client
    }

    pub fn view(&self) -> StationView {
        let now = Instant::now();
        self.with(|shared| {
            shared.station.tick(now);
            shared.station.view(now)
        })
    }

    pub fn link(&self, address: &str, code: &str) -> Result<(), String> {
        let server = with_port(address)?;
        let mut socket = greet(&server, &Greeting::Link { code: code.trim() })?;
        let (station_id, token) = match read(&mut socket)? {
            Message::Linked { station_id, token } => (station_id, token),
            _ => return Err("El código no es correcto o ya venció. Pedí otro en la caja.".into()),
        };
        let Message::State(state) = read(&mut socket)? else {
            return Err("La caja respondió algo inesperado. Probá de nuevo.".into());
        };
        let link = Link { server, station_id, token, station_name: state.station_name.clone(), pin: state.pin.clone() };
        self.config.save(&link).map_err(|error| format!("No se pudo guardar el vínculo: {error}"))?;
        self.with(|shared| {
            shared.station.link(&link.station_name);
            shared.station.apply(&state, Instant::now());
            shared.link = Some(link);
        });
        Ok(())
    }

    pub fn check_pin(&self, pin: &str) -> Result<(), String> {
        self.with(|shared| {
            let lock = shared.link.as_ref().and_then(|link| link.pin.clone());
            shared.attempts.try_open(lock.as_ref(), pin, Instant::now())
        })
    }

    pub fn unlink(&self) {
        let _ = self.config.clear();
        self.with(|shared| {
            shared.station.unlink();
            shared.link = None;
        });
    }

    fn with<T>(&self, work: impl FnOnce(&mut Shared) -> T) -> T {
        work(&mut self.shared.lock().unwrap_or_else(|poisoned| poisoned.into_inner()))
    }

    fn keep_connected(&self) {
        loop {
            if let Some(link) = self.with(|shared| shared.link.clone()) {
                let outcome = self.follow(&link);
                self.with(|shared| {
                    shared.station.set_online(false);
                    if matches!(outcome, Outcome::Rejected) && shared.link.as_ref() == Some(&link) {
                        shared.station.reject();
                    }
                });
            }
            thread::sleep(RETRY);
        }
    }

    fn follow(&self, link: &Link) -> Outcome {
        let greeting = Greeting::Enter { station_id: link.station_id, token: &link.token };
        let Ok(mut socket) = greet(&link.server, &greeting) else {
            return Outcome::Lost;
        };
        loop {
            match read(&mut socket) {
                Ok(Message::State(state)) if self.still_linked(link) => self.receive(&state),
                Ok(Message::Unlinked) => {
                    self.unlink();
                    return Outcome::Lost;
                }
                Ok(Message::Rejected { .. }) => return Outcome::Rejected,
                _ => return Outcome::Lost,
            }
        }
    }

    fn still_linked(&self, link: &Link) -> bool {
        self.with(|shared| shared.link.as_ref().is_some_and(|current| current.token == link.token))
    }

    fn receive(&self, state: &SessionState) {
        self.with(|shared| {
            shared.station.set_online(true);
            shared.station.apply(state, Instant::now());
            if let Some(link) = shared.link.as_mut() {
                if remember(link, &state.station_name, &state.pin) {
                    let _ = self.config.save(link);
                }
            }
        });
    }
}

fn remember(link: &mut Link, name: &str, pin: &Option<PinLock>) -> bool {
    if link.station_name == name && link.pin == *pin {
        return false;
    }
    link.station_name = name.into();
    link.pin = pin.clone();
    true
}

fn with_port(address: &str) -> Result<String, String> {
    let host = address.trim();
    if host.is_empty() {
        return Err("Escribí la dirección que muestra la caja".into());
    }
    Ok(if host.contains(':') { host.into() } else { format!("{host}:{DEFAULT_PORT}") })
}

fn greet(server: &str, greeting: &Greeting) -> Result<WebSocket<TcpStream>, String> {
    let unreachable = || format!("No encuentro la caja en {server}. Fijate que esté abierta y en la misma red.");
    let address = server.to_socket_addrs().ok().and_then(|mut found| found.next()).ok_or_else(unreachable)?;
    let stream = TcpStream::connect_timeout(&address, CONNECT_LIMIT).map_err(|_| unreachable())?;
    let _ = stream.set_read_timeout(Some(SILENCE_LIMIT));
    let _ = stream.set_write_timeout(Some(CONNECT_LIMIT));
    let (mut socket, _) = tungstenite::client(format!("ws://{server}/"), stream).map_err(|_| unreachable())?;
    let text = serde_json::to_string(greeting).map_err(|error| error.to_string())?;
    socket.send(Frame::text(text)).map_err(|_| unreachable())?;
    Ok(socket)
}

fn read(socket: &mut WebSocket<TcpStream>) -> Result<Message, String> {
    loop {
        match socket.read().map_err(|error| error.to_string())? {
            Frame::Text(text) => return serde_json::from_str(text.as_str()).map_err(|error| error.to_string()),
            Frame::Close(_) => return Err("La caja cerró la conexión".into()),
            _ => continue,
        }
    }
}
