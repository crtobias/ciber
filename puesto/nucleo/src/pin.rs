use std::time::{Duration, Instant};

use pbkdf2::pbkdf2_hmac;
use serde::{Deserialize, Serialize};
use sha2::Sha256;

const MAX_FAILURES: u32 = 5;
const PENALTY: Duration = Duration::from_secs(30);

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct PinLock {
    pub salt: String,
    pub hash: String,
    pub iterations: u32,
}

impl PinLock {
    pub fn opens_with(&self, pin: &str) -> bool {
        let (Ok(salt), Ok(expected)) = (hex::decode(&self.salt), hex::decode(&self.hash)) else {
            return false;
        };
        let mut actual = [0u8; 32];
        pbkdf2_hmac::<Sha256>(pin.as_bytes(), &salt, self.iterations, &mut actual);
        expected == actual
    }
}

#[derive(Default)]
pub struct PinAttempts {
    failures: u32,
    blocked_until: Option<Instant>,
}

impl PinAttempts {
    pub fn try_open(&mut self, lock: Option<&PinLock>, pin: &str, now: Instant) -> Result<(), String> {
        if let Some(until) = self.blocked_until.filter(|until| *until > now) {
            return Err(format!("Esperá {} segundos para probar de nuevo", (until - now).as_secs() + 1));
        }
        let lock = lock.ok_or("Esta PC todavía no recibió el PIN de la caja")?;
        if lock.opens_with(pin) {
            *self = Self::default();
            return Ok(());
        }
        self.failures += 1;
        if self.failures >= MAX_FAILURES {
            *self = Self { failures: 0, blocked_until: Some(now + PENALTY) };
        }
        Err("El PIN no es correcto".into())
    }
}
