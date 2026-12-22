# Baby Reveal Game

A party game for your gender reveal. Your phone is the host and is mirrored to the TV. Guests scan a QR code, type their name and answer questions on their own phones, using mobile data or any Wi-Fi. Before the reveal, the TV shows who picked boy and who picked girl, then counts down from 10 and reveals.

Files: `server.js`, `host.html`, `play.html`, `qrcode.js`, `package.json`. It needs no extra packages.

---

## One-time setup (about 15 minutes, all from your iPhone)

### Part 1: Put the files on GitHub

1. Save the zip to the Files app and tap it to unzip. You'll get a `baby-reveal-game` folder.
2. In Safari, go to **github.com** and sign up (free).
3. Tap **+** then **New repository**. Name it `baby-reveal-game`, choose **Public**, tick **Add a README file**, then tap **Create repository**.
4. Tap **Add file**, then **Upload files**, then **choose your files**. Pick the five files from the unzipped folder: `server.js`, `host.html`, `play.html`, `qrcode.js` and `package.json`. Tap **Commit changes**.

   Anyone can see the code, but not the answer. You only pick the answer at the party.

### Part 2: Put it online with Render (free, no credit card)

1. Go to **render.com**, then tap **Get Started** and sign up with your GitHub account.
2. Tap **New +**, then **Web Service**, and pick the `baby-reveal-game` repository. Allow Render to see it if asked.
3. Fill in:
   - **Language:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
   - **Instance Type:** Free
4. Under **Environment Variables**, add `HOST_PIN` with a PIN only you know, for example `2705`.
5. Tap **Deploy Web Service**. After a few minutes you'll get a link like `https://baby-reveal-game-xxxx.onrender.com`. Bookmark it.

**Rehearse once.** Open `your-link/host` on your phone and join from a second phone at `your-link`. Play a quick round, then tap **New game** at the end.

---

## At the party

**About 5 minutes before:**

1. Open `your-link/host` in Safari. The free server sleeps when unused and takes about a minute to wake up.
2. Enter your PIN.
3. **Secret setup** (before mirroring!): pick boy or girl, check the questions you want, and add your own if you like. Then tap **Hide answer and open the game**.
4. Turn on **Do Not Disturb**. Set **Auto-Lock** to Never (Settings, then Display & Brightness). Turn the phone sideways.
5. Start **Screen Mirroring** to the TV.

**Running the game:**

- **Lobby:** guests scan the QR code and type their name. Names pop up on the TV. Tap **Start the game**.
- **Each question:** guests tap an answer on their phones. When everyone's in, tap **Show answers** to see who picked what. If there's a right answer, tap **Right answer** on it to give those guests a point. Skip this for opinion questions. Then tap **Next question**.
- **Leaderboard:** shows the top scores. Tap **Final vote**.
- **Final vote:** everyone votes boy or girl on their phone. Tap **Close voting and show the teams**.
- **Team Girl vs Team Boy:** the TV shows everyone's names on each side. Tap **Start the 10-second countdown**.
- **Reveal:** the TV and every guest's phone show the answer with confetti. Right guesses get 3 bonus points, and the top scorer is crowned.

**Tips**

- Keep the host page open the whole time. It sends a small ping to keep the free server awake. If the server sleeps or restarts, the game starts over.
- If a guest's phone refreshes, they're rejoined automatically.
- Turn the volume up to hear the countdown beeps and the fanfare.

## Running it on a computer instead (optional)

With Node 18 or newer installed, run `node server.js` in this folder. The terminal shows the host link and PIN. Guests must be on the same Wi-Fi.
