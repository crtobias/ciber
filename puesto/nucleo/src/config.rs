use std::{fs, io, path::PathBuf};

use serde::{Deserialize, Serialize};

use crate::pin::PinLock;

const FILE: &str = "puesto.json";

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Link {
    pub server: String,
    pub station_id: i64,
    pub token: String,
    pub station_name: String,
    pub pin: Option<PinLock>,
}

pub struct ConfigFile {
    folder: PathBuf,
}

impl ConfigFile {
    pub fn new(folder: PathBuf) -> Self {
        Self { folder }
    }

    pub fn load(&self) -> Option<Link> {
        let text = fs::read_to_string(self.folder.join(FILE)).ok()?;
        serde_json::from_str(&text).ok()
    }

    pub fn save(&self, link: &Link) -> io::Result<()> {
        fs::create_dir_all(&self.folder)?;
        let draft = self.folder.join("puesto.json.tmp");
        fs::write(&draft, serde_json::to_vec_pretty(link)?)?;
        fs::rename(draft, self.folder.join(FILE))
    }

    pub fn clear(&self) -> io::Result<()> {
        match fs::remove_file(self.folder.join(FILE)) {
            Err(error) if error.kind() != io::ErrorKind::NotFound => Err(error),
            _ => Ok(()),
        }
    }
}
