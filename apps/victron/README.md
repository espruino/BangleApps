# Victron Instant Readout

Shows live readings from Victron Energy devices near your Bangle.js 2: solar
power, battery voltage and state of charge, grid and load power, and more.

It uses Victron's **Instant readout** Bluetooth broadcasts. The watch only
listens; it never connects to or pairs with your devices, so it works alongside
VictronConnect and doesn't need your phone.

## Supported devices

| Device | Record type | Shown on the watch | Tested on real hardware |
|---|---|---|---|
| SmartSolar / BlueSolar MPPT solar chargers | Solar charger | Solar W, battery V, charge A, yield today | Yes |
| SmartShunt, BMV-71x, Smart Battery Sense | Battery monitor | State of charge, battery V and A, time left | Sample data only |
| VE.Bus inverter/chargers (MultiPlus, Quattro, EasySolar) via a VE.Bus Smart dongle | VE.Bus | State of charge, grid W, load W, battery V | Sample data only |
| GX devices | GX device | State of charge, solar W, battery W and V | No |
| Phoenix Smart inverters | Inverter | AC out VA, V and A, battery V | No |
| Orion Smart DC-DC chargers | DC/DC converter | Input and output V | Sample data only |
| Orion XS | Orion XS | Output and input A and V | No |
| Blue Smart / Smart IP22, IP43, IP65 chargers | AC charger | Charge A, battery V, AC in A, temperature | Sample data only |
| Lithium Battery Smart | Smart Lithium | Battery V, temperature, lowest and highest cell V | Sample data only |
| Lynx Smart BMS | Lynx Smart BMS | State of charge, battery V and A, time left | Sample data only |
| Smart BatteryProtect | Smart BatteryProtect | Input and output V | Sample data only |
| Multi RS | Multi RS | Grid W, load W, solar W, battery V | Sample data only |
| Inverter RS | Inverter RS | AC out W, solar W, battery V and A | No |
| SmartShunt in DC energy meter mode | DC energy meter | Power W, battery V and A, temperature | Sample data only |

"Sample data only" means the decoder has been checked against real broadcasts
captured by other people's devices, but not with the device itself. If you own
one of these, please report whether the readings match VictronConnect.

Not every Victron product broadcasts readings. For example, the inverter part of
an EasySolar-II only does so if you add a VE.Bus Smart dongle. The settings page
shows which of your devices broadcast something the watch can use.

## Setting up

You need each device's Bluetooth address (MAC) and its encryption key. This key
is not the Bluetooth PIN: it is 32 characters long, using 0-9 and a-f.

1. **Turn on Instant readout.** In VictronConnect, open the device, tap the gear
   or ⋮ icon, then **Product info**. Turn on **Instant readout via Bluetooth**.
2. **Find the key.** On the same screen, tap **Show** next to **Instant readout
   details**. You'll see the MAC address and the encryption key.
3. **Install the app** from the Bangle.js App Loader.
4. **Add your devices.** In the App Loader, find this app and click the settings
   (download) icon to open its settings page.
   - With the watch near your Victron devices, click **Scan for Victron devices**.
     The watch listens for 8 seconds and lists what it found, including which kind
     of readings each one broadcasts.
   - Click **Add** next to each device you want.
   - Paste in each device's key. The page warns you if a key doesn't match the
     device.
   - Click **Save to watch**.

You can also add a device without scanning by clicking **Add device manually**
and typing its MAC address.

Changing a device's Bluetooth PIN in VictronConnect also changes its encryption
key. If the app shows "Wrong key", copy the new key into the settings page.

## Using the app

Each device gets a card with its name, its state (for example "Bulk" or "Float")
and up to four readings. With two or more devices, an **Overview** card at the
top combines them: state of charge, total solar, grid and load power. Swipe up
and down to scroll; press the button to exit.

- "Waiting..." means no broadcast has been received from that device yet. Check
  it's in range and that Instant readout is turned on.
- "Wrong key" means the key doesn't match the device.
- "5m old" means the last reading is that old, usually because the device is out
  of range.

Readings update about every 5 seconds. Decoding each broadcast takes about a
third of a second on the watch, so the app only decodes when a device sends a
new reading.

## Battery use

The watch listens for Bluetooth broadcasts the whole time the app is open, which
uses more battery than usual. Exit the app when you're not looking at it.

## Privacy

The encryption keys are stored on the watch in `victron.json`, in plain text,
like other app settings. Anyone who can connect to your watch could read them,
and with a key they could read that device's broadcasts. A key only allows
reading; it can't be used to control or change a device.

## Technical notes

- The decoder (`lib.js`, installed as the `victron` module) follows Victron's
  "Extra manufacturer data" specification (14-12-2022). Bangle.js firmware has no
  AES, so the module includes a small AES-128 implementation.
- The Orion XS layout isn't in that specification and is taken from the
  [victron-ble](https://github.com/keshavdv/victron-ble) library, as are the
  product names (`models.js`) and the sample broadcasts used in the tests.
- The specification lists Smart BatteryProtect fields from bit 8, but real
  broadcasts carry them straight after the record header, like the other types.
- Tests run in Node: `node apps/victron/test.js apps/victron/lib.js`.

Other apps can use the decoder:

```js
var r = require("victron").decode(new Uint8Array(advert.manufacturerData), key);
// r = {type: "solar", model: 0xA069, nonce: 1234, data: {pvPower: 120, ...}}
```
