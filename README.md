# Buji · 步记

**Plan what’s next. Keep a record of what you did.**

Buji is a Windows 11 desktop app for to-dos and a timeline of completed work. If you add a task on Monday and finish it on Wednesday, Buji keeps the original task on Monday and logs the completion on Wednesday. You can look back at both the plan and what actually happened.

[**Download Buji for Windows 11**](https://github.com/FFF-GOOD/Buji-a-perfect-notepad-app/releases/latest)

## Get started

1. Open the latest release and download the **Buji Windows ZIP** under **Assets**.
2. In Windows File Explorer, right-click the ZIP and choose **Extract All**. Open the extracted folder and keep its files together.
3. Double-click `步记.exe`. The app interface is in Simplified Chinese. You can skip the opening animation with **Esc** or **开始今天** (Start Today).

Buji runs offline once the required components are available. It uses .NET Framework 4.8 and Microsoft Edge WebView2 Runtime. If Windows reports that WebView2 is missing, use [Microsoft’s WebView2 Runtime download](https://developer.microsoft.com/microsoft-edge/webview2/#download).

## Your first day in Buji

| What you want to do | Where to click |
| --- | --- |
| Plan a task | Open **待办事项** (To-dos), then choose **添加待办** (Add To-do). |
| Finish or reopen a task | Check the box on its card. Buji adds an entry on the completion date. Uncheck it to reopen the task and remove that linked entry. |
| Log something you’ve already done | Choose **记录已办** (Log Completed) at the top of the timeline. |
| See today or scan a longer stretch | Choose **日** (Day), **周** (Week), or **月** (Month). Use the arrows to browse or the return button to jump back to the current period. |
| Edit a card | Click its pencil icon to change the title or notes. |

### Make the timeline yours

Sort completed cards by recorded time, completion time, or manual order. In manual mode, drag cards within the same day to arrange them. Buji remembers the order. You can also adjust the zoom, column widths, and row heights.

Open **选项设置** (Settings) to try the ink-wash theme, choose a background color or image, and customize the greeting that follows the ink-wash sunrise.

## Where your records live

Buji saves your records, settings, and custom background on your computer. To open the data folder, press **Windows + R**, enter `%LOCALAPPDATA%\RiGe`, and press **Enter**.

| File | Contents |
| --- | --- |
| `timeline.json` | Your current records and settings |
| `timeline.json.bak` | The previous saved copy, when available |

To back up or move your records, close Buji and copy `timeline.json`. On another PC, place the copy in the same data folder under the destination Windows account. If a file already exists there, save a copy of it first. Replacing it replaces the destination records.

## Feedback

If you find a bug, include the Buji release version, your Windows version, and the steps to reproduce it. Keep personal records and data files out of public reports. [Open an issue](https://github.com/FFF-GOOD/Buji-a-perfect-notepad-app/issues).
