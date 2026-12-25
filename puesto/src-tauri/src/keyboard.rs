#[cfg(windows)]
mod hook {
    use std::{
        ptr::null_mut,
        sync::atomic::{AtomicBool, Ordering},
        thread,
    };

    use windows_sys::Win32::{
        Foundation::{LPARAM, LRESULT, WPARAM},
        System::LibraryLoader::GetModuleHandleW,
        UI::{
            Input::KeyboardAndMouse::{GetAsyncKeyState, VK_CONTROL, VK_ESCAPE, VK_F4, VK_LWIN, VK_RWIN, VK_SPACE, VK_TAB},
            WindowsAndMessaging::{
                CallNextHookEx, GetMessageW, SetWindowsHookExW, HC_ACTION, KBDLLHOOKSTRUCT, LLKHF_ALTDOWN, MSG, WH_KEYBOARD_LL,
            },
        },
    };

    static BLOCKING: AtomicBool = AtomicBool::new(false);

    pub fn block(active: bool) {
        BLOCKING.store(active, Ordering::Relaxed);
    }

    pub fn install() {
        thread::spawn(|| unsafe {
            let hook = SetWindowsHookExW(WH_KEYBOARD_LL, Some(filter), GetModuleHandleW(std::ptr::null()), 0);
            if hook.is_null() {
                return;
            }
            let mut message: MSG = std::mem::zeroed();
            while GetMessageW(&mut message, null_mut(), 0, 0) > 0 {}
        });
    }

    unsafe extern "system" fn filter(code: i32, kind: WPARAM, data: LPARAM) -> LRESULT {
        if code == HC_ACTION as i32 && BLOCKING.load(Ordering::Relaxed) {
            let key = &*(data as *const KBDLLHOOKSTRUCT);
            let alt = key.flags & LLKHF_ALTDOWN != 0;
            let control = GetAsyncKeyState(VK_CONTROL as i32) < 0;
            if leaves_the_lock(key.vkCode as u16, alt, control) {
                return 1;
            }
        }
        CallNextHookEx(null_mut(), code, kind, data)
    }

    fn leaves_the_lock(key: u16, alt: bool, control: bool) -> bool {
        match key {
            VK_LWIN | VK_RWIN => true,
            VK_TAB | VK_F4 | VK_SPACE => alt,
            VK_ESCAPE => alt || control,
            _ => false,
        }
    }
}

#[cfg(windows)]
pub use hook::{block, install};

#[cfg(not(windows))]
pub fn block(_active: bool) {}

#[cfg(not(windows))]
pub fn install() {}
