# Low-latency stream (Moonlight + Sunshine)

The **Low-latency stream** option in CEL's Mirror panel shows your PC or Mac on the
TV with much lower lag than the TV's built-in Miracast/AirPlay receivers, with proper
audio and up to 1080p or 4K.

It uses two free apps:

- **Moonlight** on the TV (the player)
- **Sunshine** on your computer (the host)

CEL only checks whether Moonlight is installed and opens it for you. It does not
install apps or stream anything itself.

This is not a replacement for phone mirroring. For phones and tablets, keep using
the TV's built-in receiver.

## 1. Install Moonlight on the TV

Moonlight is not in the Samsung store. Install the community Tizen build:

1. On your computer or phone, open **Apps2Samsung** (https://apps2samsung.com) or
   **Samsung-Jellyfin-Installer**.
2. Pick **Moonlight** from its catalog and install it to the TV.
3. If asked, sign in with your Samsung account so it can create the signing
   certificate for your TV.

Moonlight needs Tizen 5.5 or newer. Once installed, CEL's Mirror panel shows
**Moonlight is installed.** and an **Open Moonlight** button.

## 2. Install Sunshine on your computer

Download **Sunshine** from LizardByte (https://app.lizardbyte.dev/Sunshine/) for
Windows, macOS or Linux. Install it, open its web page (it shows the address on
first run), and set a username and password. Keep it running.

## 3. Pair

1. On the TV: Mirror > Low-latency stream > **Open Moonlight**.
2. Moonlight finds your computer on the network. Pick it.
3. Moonlight shows a PIN. Enter it in Sunshine's web page under **PIN**.

## 4. Stream

- Choose **Desktop** as the app to stream your whole screen.
- Recommended: **1080p / 60 fps, 20 to 50 Mbps**. Use **HEVC** if your computer's
  GPU supports it.
- Put the TV on **5 GHz Wi-Fi or Ethernet**. Ethernet on the computer helps too.
- Turn on the TV's **Game Mode** for the lowest lag.

## Audio

Sound plays from the computer through the stream. If you hear nothing, check that
Sunshine's audio output (and your computer's output device) is set correctly.

## Tips

- For true zero lag, use an HDMI cable.
- Keep Sunshine on your home network only. Do not open its ports to the internet.
