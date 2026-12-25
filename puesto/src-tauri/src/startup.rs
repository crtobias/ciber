#[cfg(windows)]
mod registry {
    use windows_registry::CURRENT_USER;

    const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const NAME: &str = "CiberPuesto";

    pub fn enable() -> Result<(), String> {
        let program = std::env::current_exe().map_err(|error| error.to_string())?;
        CURRENT_USER
            .create(RUN)
            .and_then(|key| key.set_string(NAME, format!("\"{}\"", program.display())))
            .map_err(|error| format!("Quedó vinculada, pero no va a abrir sola con Windows: {error}"))
    }

    pub fn disable() {
        if let Ok(key) = CURRENT_USER.create(RUN) {
            let _ = key.remove_value(NAME);
        }
    }
}

#[cfg(windows)]
pub use registry::{disable, enable};

#[cfg(not(windows))]
pub fn enable() -> Result<(), String> {
    Ok(())
}

#[cfg(not(windows))]
pub fn disable() {}
