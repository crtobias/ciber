use std::{
    env,
    io::{BufRead, BufReader, Read, Write},
    net::TcpStream,
    path::PathBuf,
    process::{Child, Command, Stdio},
    thread,
    time::{Duration, Instant},
};

use nucleo::{
    config::ConfigFile,
    connection::Client,
    station::{LockReason, Phase, StationView},
};

const CASHIER: u16 = 4390;
const STATIONS: u16 = 4391;

struct Cashier {
    process: Child,
    data: PathBuf,
}

impl Cashier {
    fn start(data: PathBuf) -> Self {
        let main = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../caja/servidor/main.ts");
        let mut process = Command::new("node")
            .arg(main)
            .env("DATA_DIR", &data)
            .env("CASHIER_PORT", CASHIER.to_string())
            .env("STATION_PORT", STATIONS.to_string())
            .stdout(Stdio::piped())
            .spawn()
            .expect("node");
        let mut line = String::new();
        BufReader::new(process.stdout.take().unwrap()).read_line(&mut line).unwrap();
        Self { process, data }
    }

    fn stop(&mut self) {
        let _ = self.process.kill();
        let _ = self.process.wait();
    }

    fn call(&self, method: &str, path: &str, body: &str) -> serde_json::Value {
        let mut stream = TcpStream::connect(("127.0.0.1", CASHIER)).unwrap();
        write!(
            stream,
            "{method} /api{path} HTTP/1.1\r\nhost: localhost\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{body}",
            body.len()
        )
        .unwrap();
        let mut response = String::new();
        stream.read_to_string(&mut response).unwrap();
        let json = &response[response.find("\r\n\r\n").unwrap()..];
        let (start, end) = (json.find('{').unwrap(), json.rfind('}').unwrap());
        serde_json::from_str(&json[start..=end]).unwrap()
    }
}

impl Drop for Cashier {
    fn drop(&mut self) {
        self.stop();
    }
}

fn wait_for(client: &Client, what: &str, check: impl Fn(&StationView) -> bool) {
    let limit = Instant::now() + Duration::from_secs(12);
    while !check(&client.view()) {
        assert!(Instant::now() < limit, "no llegó a: {what}; quedó en {:?}", client.view());
        thread::sleep(Duration::from_millis(50));
    }
}

#[test]
fn a_station_follows_the_real_cashier() {
    let root = env::temp_dir().join(format!("ciber-puesto-{}", std::process::id()));
    let mut cashier = Cashier::start(root.join("caja"));
    let client = Client::start(ConfigFile::new(root.join("puesto")));
    let server = format!("127.0.0.1:{STATIONS}");

    cashier.call("PUT", "/pin", r#"{"pin":"246810"}"#);
    cashier.call("POST", "/shift/open", r#"{"openingCents":0}"#);
    cashier.call("POST", "/stations", r#"{"name":"PC-01","kind":"pc","rateId":1}"#);
    let code = cashier.call("POST", "/stations/1/link-code", "{}")["code"].as_str().unwrap().to_string();

    assert_eq!(client.view().phase, Phase::Setup);
    assert!(client.link(&server, "mal").is_err());
    client.link(&server, &code).unwrap();
    wait_for(&client, "bloqueada y en línea", |view| view.phase == Phase::Locked && view.online);

    cashier.call("POST", "/stations/1/open", "{}");
    wait_for(&client, "abierta", |view| view.phase == Phase::Running);

    cashier.stop();
    wait_for(&client, "sin conexión pero abierta", |view| !view.online && view.phase == Phase::Running);

    let restarted = Client::start(ConfigFile::new(root.join("puesto")));
    assert_eq!(restarted.view().phase, Phase::Locked);
    assert!(restarted.check_pin("000000").is_err());
    assert!(restarted.check_pin("246810").is_ok());
    drop(restarted);

    let cashier = Cashier::start(cashier.data.clone());
    wait_for(&client, "reconectada", |view| view.online && view.phase == Phase::Running);

    cashier.call("POST", "/sessions/1/stop", "{}");
    wait_for(&client, "a la espera de pago", |view| view.reason == LockReason::AwaitingPayment);
    cashier.call("POST", "/sessions/1/pay", r#"{"method":"cash"}"#);
    wait_for(&client, "libre", |view| view.phase == Phase::Locked && view.reason == LockReason::Free);
}
