use std::time::{Duration, Instant};

use serde::Serialize;

use crate::protocol::{Mode, SessionState};

const FAREWELL: Duration = Duration::from_secs(60);

#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Phase {
    Setup,
    Locked,
    Running,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum LockReason {
    Free,
    Finished,
    AwaitingPayment,
    Rejected,
}

#[derive(Clone, PartialEq, Eq, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StationView {
    pub phase: Phase,
    pub station_name: String,
    pub online: bool,
    pub reason: LockReason,
    pub mode: Option<Mode>,
    pub remaining_seconds: Option<u64>,
    pub elapsed_seconds: u64,
}

struct Session {
    mode: Mode,
    started: Instant,
    already_elapsed: Duration,
    deadline: Option<Instant>,
}

#[derive(Default)]
pub struct Station {
    linked: bool,
    name: String,
    online: bool,
    rejected: bool,
    awaiting_payment: bool,
    session: Option<Session>,
    ended_at: Option<Instant>,
}

impl Station {
    pub fn link(&mut self, name: &str) {
        *self = Self { linked: true, name: name.into(), ..Self::default() };
    }

    pub fn unlink(&mut self) {
        *self = Self::default();
    }

    pub fn reject(&mut self) {
        self.rejected = true;
        self.session = None;
    }

    pub fn set_online(&mut self, online: bool) {
        self.online = online;
    }

    pub fn apply(&mut self, state: &SessionState, now: Instant) {
        let was_running = self.is_running(now);
        self.name = state.station_name.clone();
        self.rejected = false;
        self.awaiting_payment = state.awaiting_payment;
        self.session = state.mode.filter(|_| state.unlocked).map(|mode| Session {
            mode,
            started: now,
            already_elapsed: Duration::from_millis(state.elapsed_ms),
            deadline: state.remaining_ms.map(|left| now + Duration::from_millis(left)),
        });
        if self.session.is_some() {
            self.ended_at = None;
        } else if was_running && !state.awaiting_payment {
            self.ended_at = Some(now);
        }
    }

    pub fn tick(&mut self, now: Instant) {
        if self.session.is_some() && !self.is_running(now) {
            self.session = None;
            self.ended_at = Some(now);
        }
    }

    pub fn view(&self, now: Instant) -> StationView {
        let session = self.session.as_ref().filter(|_| self.is_running(now));
        StationView {
            phase: match (self.linked, session) {
                (false, _) => Phase::Setup,
                (true, None) => Phase::Locked,
                (true, Some(_)) => Phase::Running,
            },
            station_name: self.name.clone(),
            online: self.online,
            reason: self.reason(now),
            mode: session.map(|session| session.mode),
            remaining_seconds: session.and_then(|session| session.deadline).map(|end| seconds_up(end - now)),
            elapsed_seconds: session.map_or(0, |session| (session.already_elapsed + (now - session.started)).as_secs()),
        }
    }

    fn is_running(&self, now: Instant) -> bool {
        self.session.as_ref().is_some_and(|session| session.deadline.is_none_or(|end| end > now))
    }

    fn reason(&self, now: Instant) -> LockReason {
        if self.rejected {
            LockReason::Rejected
        } else if self.awaiting_payment {
            LockReason::AwaitingPayment
        } else if self.ended_at.is_some_and(|end| now - end < FAREWELL) {
            LockReason::Finished
        } else {
            LockReason::Free
        }
    }
}

fn seconds_up(left: Duration) -> u64 {
    left.as_millis().div_ceil(1000) as u64
}

#[cfg(test)]
mod tests {
    use super::*;

    fn state(mode: Option<Mode>, remaining_ms: Option<u64>) -> SessionState {
        SessionState {
            station_name: "PC-01".into(),
            unlocked: mode.is_some(),
            mode,
            remaining_ms,
            elapsed_ms: 0,
            awaiting_payment: false,
            pin: None,
        }
    }

    fn linked() -> Station {
        let mut station = Station::default();
        station.link("PC-01");
        station
    }

    #[test]
    fn without_a_link_it_never_locks() {
        assert_eq!(Station::default().view(Instant::now()).phase, Phase::Setup);
    }

    #[test]
    fn a_linked_station_starts_locked_even_offline() {
        assert_eq!(linked().view(Instant::now()).phase, Phase::Locked);
    }

    #[test]
    fn prepaid_time_locks_by_itself_without_network() {
        let now = Instant::now();
        let mut station = linked();
        station.apply(&state(Some(Mode::Prepaid), Some(60_000)), now);
        station.set_online(false);
        let almost = now + Duration::from_millis(59_500);
        station.tick(almost);
        assert_eq!(station.view(almost).phase, Phase::Running);
        assert_eq!(station.view(almost).remaining_seconds, Some(1));
        let end = now + Duration::from_secs(60);
        station.tick(end);
        assert_eq!(station.view(end).phase, Phase::Locked);
        assert_eq!(station.view(end).reason, LockReason::Finished);
        assert_eq!(station.view(end + FAREWELL).reason, LockReason::Free);
    }

    #[test]
    fn open_time_keeps_running_without_network() {
        let now = Instant::now();
        let mut station = linked();
        station.apply(&state(Some(Mode::Open), None), now);
        station.set_online(false);
        let later = now + Duration::from_secs(36_000);
        station.tick(later);
        assert_eq!(station.view(later).phase, Phase::Running);
        assert_eq!(station.view(later).elapsed_seconds, 36_000);
    }

    #[test]
    fn stopping_from_the_cashier_locks_and_asks_for_payment() {
        let now = Instant::now();
        let mut station = linked();
        station.apply(&state(Some(Mode::Open), None), now);
        station.apply(&SessionState { awaiting_payment: true, ..state(None, None) }, now);
        assert_eq!(station.view(now).phase, Phase::Locked);
        assert_eq!(station.view(now).reason, LockReason::AwaitingPayment);
    }

    #[test]
    fn a_rejected_station_stays_locked() {
        let now = Instant::now();
        let mut station = linked();
        station.apply(&state(Some(Mode::Open), None), now);
        station.reject();
        assert_eq!(station.view(now).phase, Phase::Locked);
        assert_eq!(station.view(now).reason, LockReason::Rejected);
    }
}
