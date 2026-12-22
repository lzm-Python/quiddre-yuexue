const { app, BrowserWindow, Menu, dialog } = require('electron');
const path = require('path');

// 单实例
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
    app.quit();
}

let win = null;

function createWindow() {
    win = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1000,
        minHeight: 700,
        show: false,
        backgroundColor: '#f7f1e4',
        autoHideMenuBar: true,
        title: '粤学 · 粤拼声母韵母 + 九声六调',
        icon: path.join(__dirname, 'app', 'icon.png'),
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            webSecurity: true,
        }
    });

    Menu.setApplicationMenu(null);

    // 跟读录音需要麦克风
    try {
        const ses = win.webContents.session;
        if (ses.setPermissionRequestHandler) {
            ses.setPermissionRequestHandler((wc, permission, cb) => {
                if (permission === 'media' || permission === 'audioCapture' || permission === 'microphone') cb(true);
                else cb(false);
            });
        }
        if (ses.setPermissionCheckHandler) {
            ses.setPermissionCheckHandler((wc, permission) => permission === 'media' || permission === 'audioCapture' || permission === 'microphone');
        }
    } catch (e) {}

    win.loadFile(path.join(__dirname, 'app', 'index.html'));

    win.once('ready-to-show', () => {
        win.show();
    });

    // F12 开发者工具
    win.webContents.on('before-input-event', (event, input) => {
        if (input.key === 'F12' && input.type === 'keyDown') {
            win.webContents.toggleDevTools();
        }
        if (input.key === 'Escape' && input.type === 'keyDown') {
            // 不关闭窗口，留空
        }
    });

    win.on('closed', () => { win = null; });
}

// 更新检查：只对安装版生效，开发运行不启用
function setupUpdater() {
    if (!app.isPackaged) return;

    let autoUpdater;
    try {
        autoUpdater = require('electron-updater').autoUpdater;
    } catch (e) {
        return;
    }

    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;

    let asking = false;

    function restoreTitle() {
        if (win && !win.isDestroyed()) {
            win.setProgressBar(-1);
            win.setTitle('粤学 · 粤拼声母韵母 + 九声六调');
        }
    }

    autoUpdater.on('update-available', (info) => {
        if (asking) return;
        asking = true;
        dialog.showMessageBox(win, {
            type: 'info',
            title: '有新版本',
            message: '粤学 ' + info.version + ' 已发布',
            detail: '当前版本是 ' + app.getVersion() + '。要现在下载吗？下载完成后重启就能用上新版本。',
            buttons: ['下载并安装', '以后再说'],
            defaultId: 0,
            cancelId: 1,
            noLink: true
        }).then((r) => {
            asking = false;
            if (r.response === 0) {
                autoUpdater.downloadUpdate().catch(() => {});
            }
        });
    });

    autoUpdater.on('download-progress', (p) => {
        if (win && !win.isDestroyed()) {
            win.setProgressBar(Math.max(0, Math.min(1, p.percent / 100)));
            win.setTitle('粤学 · 正在下载更新 ' + Math.round(p.percent) + '%');
        }
    });

    autoUpdater.on('update-downloaded', () => {
        restoreTitle();
        dialog.showMessageBox(win, {
            type: 'info',
            title: '更新已就绪',
            message: '新版本已经下载完成',
            detail: '点「立即重启」马上装上新版本；选「稍后」会在下次退出粤学时自动装。',
            buttons: ['立即重启', '稍后'],
            defaultId: 0,
            cancelId: 1,
            noLink: true
        }).then((r) => {
            if (r.response === 0) {
                autoUpdater.quitAndInstall(false, true);
            }
        });
    });

    // 查不到更新、断网、GitHub 不通，一律静默，不打扰使用
    autoUpdater.on('error', () => {});

    setTimeout(() => {
        autoUpdater.checkForUpdates().catch(() => {});
    }, 15000);

    // 程序长开时每 6 小时再查一次
    setInterval(() => {
        autoUpdater.checkForUpdates().catch(() => {});
    }, 6 * 60 * 60 * 1000);
}

app.on('second-instance', () => {
    if (win) {
        if (win.isMinimized()) win.restore();
        win.focus();
    }
});

app.whenReady().then(() => {
    createWindow();
    setupUpdater();
});

app.on('window-all-closed', () => {
    app.quit();
});
