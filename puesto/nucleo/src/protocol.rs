use serde::{Deserialize, Serialize};

use crate::pin::PinLock;

#[derive(Serialize)]
#[serde(tag = "type", rename_all = "lowercase", rename_all_fields = "camelCase")]
pub enum Greeting<'a> {
    Link { code: &'a str },
    Enter { station_id: i64, token: &'a str },
}

#[derive(Deserialize, Clone, Copy, PartialEq, Eq, Debug, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    Prepaid,
    Open,
}

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct SessionState {
    pub station_name: String,
    pub unlocked: bool,
    pub mode: Option<Mode>,
    pub remaining_ms: Option<u64>,
    pub elapsed_ms: u64,
    pub awaiting_payment: bool,
    pub pin: Option<PinLock>,
}

#[derive(Deserialize, Debug)]
#[serde(tag = "type", rename_all = "lowercase", rename_all_fields = "camelCase")]
pub enum Message {
    Linked { station_id: i64, token: String },
    State(SessionState),
    Unlinked,
    Rejected { reason: String },
}
