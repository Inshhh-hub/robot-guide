/* Wiring guide, written from photos of the real parts.
   PIN NUMBERS ARE RECOMMENDED DEFAULTS: change them in PINS below if your firmware differs. */
(function () {
  const el = document.getElementById('view-wiring');
  if (!el) return;

  /* Single source of truth. ADC1 pins only for analog, no boot-strapping pins, no pin that pulses at boot (GPIO14). */
  const PINS = {
    PWM_L: 25, DIR_L: 26, PWM_R: 18, DIR_R: 19,
    MQ_AO: 34, SOIL_AO: 35, DHT: 23, SDA: 21, SCL: 22,
    BUZZER: 32, LED_RED: 13, LED_GREEN: 33, SERVO: 4
  };

  const C = { red: '#d0342c', black: '#222', yellow: '#e0b21a', green: '#2f9e44', blue: '#2b6fd6', orange: '#e0731f', white: '#bdbdbd', purple: '#8a4fd0', brown: '#8b5a2b' };
  const img = n => `assets/parts/${n}.jpg`;

  /* ---------------- 1. things to fix before powering anything ---------------- */
  const ISSUES = [
    ['bad', 'The charger does not match the battery', 'Your charger is marked 12.6 V, 1.5 A (a 3-cell charger). The battery pack is marked 2Cell 7.4 V, so it is a 2-cell pack that charges to 8.4 V. Do not plug this charger into the pack. Buy an 8.4 V, 1 to 2 A charger made for 2-cell lithium, or ask the seller whether the pack\'s round plug has its own charge controller.'],
    ['bad', 'The BMS board is for a different pack', 'The green board is a 3-cell, 20 A protection board (HW-375). Its pads read 0 V, 4.2 V, 8.4 V and 12.6 V, which are the taps of a 3-cell pack. Your pack says "Protected Battery Pack" and is 2-cell, so leave this board out.'],
    ['warn', 'Plug types do not match', 'The pack ends in a red T-shaped (Deans-style) plug. The yellow connector you have is XT60. They do not mate. Either fit an XT60 to the pack lead, or fit a matching T-plug on the robot side. Keep the polarity red = plus.'],
    ['warn', 'Set the buck converter before connecting the Pi', 'Your blue step-down board (IN+, IN-, OUT+, OUT- pads, blue trimmer marked 503) is the buck converter. It arrives at an unknown output voltage. Connect only the battery to IN, with nothing on OUT, and turn the trimmer until a multimeter reads 5.1 V on OUT. Only then connect the Pi. It has bare solder pads, so solder thick wires to them. Do not use thin jumper wires for Pi power.'],
    ['warn', 'The switch is rated for mains AC', 'The KCD3 rocker says 15 A 250 V AC. DC at 7.4 V is harder on a switch because the arc does not die out. It will work for the bench, but fit a fuse (start with 10 A) and replace the switch with a DC-rated one before long runs. It has three tabs: use a multimeter in continuity mode to find the two that connect when it is on. The third tab is for the lamp.'],
    ['warn', 'Wheel hub may not fit the motor shaft', 'The yellow wheel looks like a standard TT-motor wheel. Your JGB37-520 motors have a single 6 mm D-shaped shaft. Test one wheel on one motor before you build. If it does not fit, buy 6 mm hubs or a wheel made for this shaft.'],
    ['info', 'The two buzzers are not marked active or passive', 'To find out, connect a buzzer between an ESP32 GPIO pin and GND, and set the pin high. A steady tone means active. Only a click means passive, which needs a tone signal from code. A buzzer draws more than a GPIO pin should supply for long, so use an NPN transistor for the final build.'],
    ['warn', 'The ESP32-CAM has no USB port', 'Your ESP32-CAM board (with the OV3660 camera and micro-SD slot) cannot be flashed by plain USB. You need a 3.3 V USB-to-serial adapter (FTDI or CP2102) or the small "MB" programmer base. While flashing, link IO0 to GND, then remove the link and press reset. Power it from 5 V with good current, because it resets when the supply dips.'],
    ['info', 'Still not photographed', 'RPLIDAR C1, fuse and the resistors (10 k, 20 k, 220 ohm). Send photos of these and I will add their labels.']
  ];

  /* ---------------- 2. parts identified from the photos ---------------- */
  const PARTS = [
    ['ESP32 DevKit V1', 'esp32-front', '30-pin board with USB-C. Fifteen pins per side. VIN is the 5 V pin and 3V3 is the 3.3 V pin. VP and VN are GPIO36 and GPIO39 and are input-only.', 'Avoid D12, D15, D2 and D5 for outputs wired to other boards. They affect boot.'],
    ['Raspberry Pi 4 Model B', 'pi4', 'USB-C power input, two blue USB 3 ports, two USB 2 ports, two micro-HDMI, Ethernet, 40-pin header.', 'Needs 5.1 V at 3 A. Under-voltage causes random crashes.'],
    ['Cytron MDD10A REV2.0', 'mdd10a', 'Dual-channel 10 A motor driver. Signal header labelled GND, PWM2, DIR2, PWM1, DIR1. Motor terminals M1A, M1B (channel 1) and M2A, M2B (channel 2). Green block is motor power in.', 'Check the + and - marks printed beside the green block before wiring power.'],
    ['Connector bag', 'connectors', 'A white housing, five crimp terminals and three nylon standoffs. This looks like the mating plug for the MDD10A signal header, plus board standoffs.', 'Crimp the five wires, or ask the lab to do it.'],
    ['Battery pack, 6000 mAh', 'battery', 'Pro Range Li-ion pack, 2Cell 7.4 V, 3C, "protected". Red T-plug for power, a white 3-pin balance plug, and a black round plug whose purpose is not printed.', 'Fully charged is 8.4 V. Never below 6 V.'],
    ['Wall charger', 'charger', 'Marked LION battery charger, output 12.6 V, 1.5 A max, input 100 to 240 V AC.', 'Does not match a 2-cell pack. See the warning above.'],
    ['BMS board HW-375', 'bms', '3-cell, 20 A protection board. Pads 0 V, 4.2 V, 8.4 V, 12.6 V, plus P- and P+.', 'Not needed with this protected 2-cell pack.'],
    ['Cell voltage checker', 'bx100', 'Three-digit display with a low-voltage buzzer. It plugs into the pack\'s white balance connector and shows cell voltages.', 'Use it before each run and when charging.'],
    ['KCD3 rocker switch', 'switch', 'Waterproof rocker, 3 tabs, rated 15 A 250 V AC.', 'Put it in the battery positive lead, then the fuse.'],
    ['XT60 plug', 'xt60', 'Yellow XT60 connector, male pins.', 'Does not mate with the pack\'s T-plug.'],
    ['JGB37-520 motor', 'motor', 'Marked DC 6 V, 200 RPM, date 2024-12-28. Two solder tabs and a 6 mm D-shaft. No encoder.', 'Solder wires to the tabs. Position is dead-reckoned because there is no encoder.'],
    ['Yellow wheel', 'wheel', 'Plastic hub with a rubber tyre. Check the bore against the 6 mm D-shaft.', ''],
    ['MPU-6050 module', 'mpu-front', 'Eight pins printed INT, ADO, XCL, XDA, SDA, SCL, GND, VCC (left to right in the photo). Header pins are loose or loosely fitted.', 'Solder the header if it is not soldered. Only VCC, GND, SDA and SCL are needed.'],
    ['DHT22 module (3 pins)', 'dht-front', 'White sensor on a small board, pins printed -, OUT, +. The pull-up resistor is already on the board.', 'Powered from 3.3 V.'],
    ['MQ gas module', 'mq-front', 'Blue "MH / Flying-Fish" module with a metal-mesh sensor, a blue trimmer, a power LED and a DOUT LED. Four pins: VCC, GND, DO, AO. The sensor type is not printed on the cap.', 'Read the pin names printed on the back of the board.'],
    ['Buzzers (two)', 'buzzer-a', 'Two small black round buzzers. One has two pins, the other is marked +.', 'Test which is active (see the warning above).'],
    ['ESP32-CAM (AI-Thinker)', 'esp32cam', 'ESP32-S module with a micro-SD slot and a ribbon socket for the camera. Pin labels are printed on the back edge (3V3, IO16, IO0, GND, VCC, U0R, U0T and more). There is no USB port.', 'VCC takes 5 V. Flash through U0R and U0T with a 3.3 V serial adapter.'],
    ['OV3660 camera', 'ov3660', 'Small camera on an orange ribbon cable. It plugs into the ribbon socket on the ESP32-CAM.', 'Lift the black latch, slide the ribbon in with the contacts facing the board, press the latch down.'],
    ['Soil sensor board (LM393)', 'soil-board', 'Small blue board with a trimmer and a comparator chip. It has a row of pins for VCC, GND, DO and AO and a 2-pin socket for the probe.', 'Read the exact pin names printed on the board.'],
    ['Soil probe', 'soil-probe', 'Two-prong probe with a short black and red lead and a white 2-pin plug that goes to the soil board.', 'Water or damp ground bridges the two prongs. Keep the board dry.'],
    ['Red LEDs (two)', 'led', 'Two 5 mm red LEDs. The longer leg is the plus (anode).', 'Use a 220 ohm resistor in series.'],
    ['Buck converter (XL4015 type)', 'buck', 'Blue 5 A step-down board with a gold coil, a small heatsink and a blue trimmer. Pads: IN+ and IN- at one end, OUT+ and OUT- at the other.', 'Check the output with a multimeter before connecting anything. Keep the heatsink clear of metal.'],
    ['Jumper wires', 'jumpers', 'Ribbons of male-male, male-female and female-female jumpers, plus a few loose red, black and orange wires with pins.', 'Good for signals. Too thin for motor or Pi power.'],
    ['Breadboards', 'breadboards', 'Two half-size boards, 30 columns each, rows a to e and f to j, and two power rails on each side.', 'The rails do not connect between the two boards. Jumper them.']
  ];

  /* ---------------- 3. power chain ---------------- */
  const POWER_STEPS = [
    ['Battery plug', 'Battery + (red) goes to the switch, then the fuse. Battery - (black) goes to the common ground point.'],
    ['After the fuse', 'Split the positive into two: one to the MDD10A power block, one to the buck converter input. Use wire thick enough for the motors (about 18 to 20 AWG).'],
    ['Common ground', 'Battery -, MDD10A power -, buck -, Raspberry Pi GND, ESP32 GND and all sensor grounds meet at one point. A bad shared ground is the most common fault.'],
    ['Buck output', 'Set it to about 5.1 V first. Then feed the Pi (USB-C power, or GPIO pins 2 and 6) and the ESP32-CAM.'],
    ['ESP32 power', 'The ESP32 takes power from the Pi\'s USB port through the same cable that carries serial data.']
  ];

  /* ---------------- 4. connection table: [group, part pin, connects to, colour, note] ---------------- */
  const WIRES = [
    ['Power', 'Battery + (red T-plug)', 'Switch, then fuse (start with 10 A)', 'red', 'Wire with the battery unplugged.'],
    ['Power', 'Fuse output', 'MDD10A power block + and buck IN +', 'red', ''],
    ['Power', 'Battery - (black)', 'MDD10A power block -, buck IN -, common ground', 'black', ''],
    ['Power', 'Buck OUT +', 'Pi USB-C power lead, or Pi GPIO pin 2 (5 V)', 'red', 'Pi GPIO pin 2 bypasses the Pi\'s input protection. Be exact.'],
    ['Power', 'Buck OUT -', 'Pi GPIO pin 6 (GND) if used, and common ground', 'black', ''],
    ['Power', 'Buck OUT +', 'ESP32-CAM 5V and servo red wire', 'red', 'Not from the ESP32 3V3 pin.'],

    ['ESP32', 'USB-C port', 'Raspberry Pi USB-A port', 'white', 'Use a data cable, not a charge-only cable. Power and serial in one.'],
    ['ESP32', 'GND', 'Common ground', 'black', ''],

    ['Motor driver MDD10A', 'PWM1', `ESP32 D${PINS.PWM_L}`, 'orange', 'Left side speed.'],
    ['Motor driver MDD10A', 'DIR1', `ESP32 D${PINS.DIR_L}`, 'yellow', 'Left side direction.'],
    ['Motor driver MDD10A', 'PWM2', `ESP32 D${PINS.PWM_R}`, 'orange', 'Right side speed.'],
    ['Motor driver MDD10A', 'DIR2', `ESP32 D${PINS.DIR_R}`, 'yellow', 'Right side direction.'],
    ['Motor driver MDD10A', 'GND (signal header)', 'ESP32 GND', 'black', 'Needed even though the power grounds are joined.'],
    ['Motor driver MDD10A', 'M1A, M1B', 'Both left motors in parallel', 'blue', 'The two left motors share these two terminals.'],
    ['Motor driver MDD10A', 'M2A, M2B', 'Both right motors in parallel', 'blue', 'Motors face opposite ways, so one side spins backwards for "forward". Fix it in firmware or swap that side\'s two wires.'],

    ['MQ gas module', 'VCC', 'ESP32 VIN (5 V)', 'red', 'The heater needs 5 V.'],
    ['MQ gas module', 'GND', 'Ground rail', 'black', ''],
    ['MQ gas module', 'AO', `10 k resistor, then ESP32 D${PINS.MQ_AO}`, 'purple', `Add a 20 k resistor from D${PINS.MQ_AO} to GND. The divider turns 5 V into 3.3 V.`],
    ['MQ gas module', 'DO', 'Not used', 'white', 'Leave it unconnected. The trimmer sets its threshold.'],

    ['DHT22 module', '+', 'ESP32 3V3', 'red', ''],
    ['DHT22 module', 'OUT', `ESP32 D${PINS.DHT}`, 'green', 'Pull-up is on the module.'],
    ['DHT22 module', '-', 'Ground rail', 'black', ''],

    ['Soil sensor board', 'VCC', 'ESP32 3V3', 'red', 'Probe plugs into the board socket. Read the printed pin names.'],
    ['Soil sensor board', 'AO', `ESP32 D${PINS.SOIL_AO}`, 'purple', 'Input-only analog pin. DO is not used.'],
    ['Soil sensor board', 'GND', 'Ground rail', 'black', ''],

    ['MPU-6050', 'VCC', 'ESP32 3V3', 'red', ''],
    ['MPU-6050', 'GND', 'Ground rail', 'black', ''],
    ['MPU-6050', 'SDA', `ESP32 D${PINS.SDA}`, 'blue', 'I2C data. Not XDA.'],
    ['MPU-6050', 'SCL', `ESP32 D${PINS.SCL}`, 'yellow', 'I2C clock. Not XCL.'],
    ['MPU-6050', 'ADO', 'Ground rail', 'black', 'Sets I2C address 0x68.'],

    ['Buzzer and LEDs', 'Buzzer +', `ESP32 D${PINS.BUZZER}`, 'orange', 'Bench test only. Final build: NPN transistor, buzzer on 5 V.'],
    ['Buzzer and LEDs', 'Buzzer -', 'Ground rail', 'black', ''],
    ['Buzzer and LEDs', 'Red LED (long leg)', `220 ohm, then ESP32 D${PINS.LED_RED}`, 'red', 'Short leg to GND. Hazard alert.'],
    ['Buzzer and LEDs', 'Green LED (long leg)', `220 ohm, then ESP32 D${PINS.LED_GREEN}`, 'green', 'Short leg to GND. Status OK.'],
    ['Buzzer and LEDs', 'SG90 servo signal (optional)', `ESP32 D${PINS.SERVO}`, 'orange', 'Servo power from the 5 V buck, ground to common ground.'],

    ['Raspberry Pi', 'USB port', 'ESP32 USB-C', 'white', 'Telemetry and drive commands.'],
    ['Raspberry Pi', 'USB port', 'RPLIDAR C1 USB adapter', 'white', 'A blue USB 3 port is fine. Check it appears as a serial port.'],
    ['ESP32-CAM', '5V', 'Buck 5 V', 'red', 'A weak supply causes reboots.'],
    ['ESP32-CAM', 'GND', 'Common ground', 'black', ''],
    ['ESP32-CAM', 'IO0 (flashing only)', 'GND', 'black', 'Link IO0 to GND while uploading, then remove it and press reset.']
  ];

  /* ---------------- 5. breadboard layout ---------------- */
  const BB_A = [
    ['Rails, top pair', '+ = 5 V from VIN, - = GND'],
    ['Rails, bottom pair', '+ = 3.3 V from 3V3, - = GND'],
    ['ESP32', 'Pins in rows b (VIN side row) and j (3V3 side row), USB-C hanging over the left edge. Check your pin rows are 1.0 in (25.4 mm) apart. If they are 0.9 in apart, use rows b and i.'],
    ['Free holes', 'Rows a, c, d, e above the board and f, g, h, i below it connect to the same ESP32 pins. Plug jumpers there.'],
    ['Jumper 1', 'VIN column to the top + rail'],
    ['Jumper 2', 'GND column (top row) to the top - rail'],
    ['Jumper 3', '3V3 column to the bottom + rail'],
    ['Jumper 4', 'GND column (bottom row) to the bottom - rail, and one long jumper from the top - rail to the bottom - rail']
  ];
  const BB_B = [
    ['Rail links', 'Four jumpers from board A rails to the same rails on board B: 5 V, 3.3 V and both GND.'],
    ['MPU-6050', 'Header in row h, columns 1 to 8: INT, ADO, XCL, XDA, SDA, SCL, GND, VCC. Jumpers from the same columns: SDA to ESP32 D21, SCL to D22, GND to - rail, VCC to 3.3 V rail, ADO to - rail.'],
    ['DHT22', 'Three pins in row c, columns 11 to 13 (-, OUT, +). Jumpers: - to GND, + to 3.3 V, OUT to D23.'],
    ['Soil board', 'Pins in row c, columns 16 to 19: VCC to 3.3 V, GND to ground, AO to D35. Check the printed names first.'],
    ['MQ module', 'Four pins in row h, columns 21 to 24. VCC to 5 V rail, GND to ground. AO column: 10 k resistor from the AO column to column 27. In column 27, add a 20 k resistor from the column to the - rail. Jumper from column 27 to ESP32 D34.'],
    ['Buzzer', 'Buzzer + to ESP32 D32 and - to ground. Bench test only.'],
    ['LEDs', 'Each LED long leg through 220 ohm to D13 or D33, short leg to ground.'],
    ['Not on the breadboard', 'Motor driver, battery, buck converter and motors wire directly. Only the signal wires come to the breadboard.']
  ];

  const STEPS = [
    ['Test the ESP32 alone', 'Plug the ESP32 into the Pi or a laptop by USB-C. Upload a blink sketch.', 'The board is found as a serial port and the sketch runs.'],
    ['Lay the power rails', 'Seat the ESP32 on board A. Make jumpers 1 to 4. Link the rails to board B.', 'Multimeter reads about 5 V on the top + rail and 3.3 V on the bottom + rail.'],
    ['Add the MPU-6050', 'VCC, GND, SDA, SCL, ADO as in the layout. Run an I2C scanner.', 'The scanner finds address 0x68.'],
    ['Add the DHT22', 'Pins -, OUT, +. Read it every 2 seconds.', 'Temperature near room temperature and humidity between 30 and 70 %.'],
    ['Add the soil probe', 'VCC, AOUT, GND. Print the raw number.', 'The number changes clearly when you wet the probe tip. Note both numbers.'],
    ['Add the MQ module and divider', 'Build the divider first. Measure column 27 with 5 V on the AO column: about 3.3 V. Then connect it to D34.', 'After 10 to 15 minutes of warm-up, the reading is steady in clean air.'],
    ['Add buzzer and LEDs', 'Test which buzzer is active. Add resistors to the LEDs.', 'All three respond to code.'],
    ['Wire the motor driver, battery last', 'Signal wires from the ESP32. Motors to M1A/M1B and M2A/M2B. Wheels off the ground. Switch off. Connect the battery last, then the switch.', 'Each side turns both ways. If you stop sending commands, the motors stop after 0.5 s.'],
    ['Connect the Raspberry Pi', 'Power the Pi from the buck. Plug the ESP32 into a Pi USB port.', 'JSON telemetry lines arrive about 10 times a second.'],
    ['Connect the LiDAR', 'Plug the RPLIDAR adapter into a Pi USB port and start the ROS 2 launch.', '/scan runs at about 10 Hz.'],
    ['Connect the camera', 'ESP32-CAM from the buck 5 V and ground. Flash it with IO0 linked to GND, then remove the link.', 'You can open the video stream.']
  ];

  const RULES = [
    'Switch everything off before you move a wire.',
    'Check polarity twice. Reversed power kills boards instantly.',
    'Every board shares one ground.',
    'Never put 5 V on an ESP32 input pin. Use the divider.',
    'Never charge the pack with the 12.6 V charger.',
    'Fuse the battery positive lead.',
    'Keep motor wires away from sensor wires.',
    'Wheels off the ground for the first motor test.'
  ];

  const TROUBLE = [
    ['The Pi does not see the ESP32', 'Try another USB-C cable. Many are charge-only. Run ls /dev/ttyUSB* /dev/ttyACM* on the Pi. When uploading, hold the BOOT button while it says Connecting.'],
    ['Motors do not move', 'Check the MDD10A power LED is on, battery plug seated, fuse intact and the signal header GND is wired to the ESP32. Confirm PWM is above 0.'],
    ['One side spins the wrong way', 'The motors face opposite directions. Invert the direction for that side in firmware, or swap that side\'s two motor wires.'],
    ['The ESP32 or Pi resets when motors start', 'The supply is dipping. Check the fuse, thin wires and a weak buck converter. Keep the Pi on the buck, not on the motor rail.'],
    ['MQ reads 4095 or 0 all the time', '4095 usually means the divider is missing or the pin is on the wrong wire. Zero means no power to the module. Let it warm up 10 to 15 minutes.'],
    ['DHT22 returns NaN', 'Check the pin order -, OUT, +, and read no faster than once every 2 seconds.'],
    ['I2C scanner finds nothing', 'Swap SDA and SCL, check 3.3 V and ground, and make sure the header pins are soldered. If ADO is high the address is 0x69.'],
    ['Wet probe reading is backwards', 'This is normal. Many probes read lower when wet. Store the dry and wet numbers and compare against them.'],
    ['No /scan from the LiDAR', 'Check the USB cable, the serial port name and permissions (the user must be in the dialout group).'],
    ['Pi shows a lightning icon', 'Under-voltage. Check the buck setting, cable and connector. In a terminal: vcgencmd get_throttled.']
  ];

  /* ---------------- helpers ---------------- */
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  /* ESP32 pin diagram. USB-C at the bottom, as in your photo of the back side. */
  function esp32Svg() {
    const L = ['EN', 'VP', 'VN', 'D34', 'D35', 'D32', 'D33', 'D25', 'D26', 'D27', 'D14', 'D12', 'D13', 'GND', 'VIN'];
    const R = ['D23', 'D22', 'TX0', 'RX0', 'D21', 'D19', 'D18', 'D5', 'TX2', 'RX2', 'D4', 'D2', 'D15', 'GND', '3V3'];
    const role = {};
    const put = (n, t, c) => { role['D' + n] = [t, c]; };
    put(PINS.PWM_L, 'PWM1 left speed', '#e0731f'); put(PINS.DIR_L, 'DIR1 left direction', '#e0b21a');
    put(PINS.PWM_R, 'PWM2 right speed', '#e0731f'); put(PINS.DIR_R, 'DIR2 right direction', '#e0b21a');
    put(PINS.MQ_AO, 'MQ AO (via divider)', '#8a4fd0'); put(PINS.SOIL_AO, 'Soil probe AOUT', '#8a4fd0');
    put(PINS.DHT, 'DHT22 OUT', '#2f9e44'); put(PINS.SDA, 'MPU-6050 SDA', '#2b6fd6'); put(PINS.SCL, 'MPU-6050 SCL', '#2b6fd6');
    put(PINS.BUZZER, 'Buzzer', '#d0342c'); put(PINS.LED_RED, 'Red LED', '#d0342c'); put(PINS.LED_GREEN, 'Green LED', '#2f9e44'); put(PINS.SERVO, 'Servo signal (optional)', '#e0731f');
    role.VIN = ['5 V to MQ module', '#d0342c']; role['3V3'] = ['3.3 V to sensors', '#d0342c'];
    const top = 62, gap = 34, bx = 260, bw = 150;
    let s = `<svg viewBox="0 0 680 640" role="img" aria-label="ESP32 pin map" style="width:100%;max-width:680px;height:auto;font-family:var(--mono);font-size:12px">`;
    s += `<rect x="${bx}" y="${top - 24}" width="${bw}" height="${gap * 14 + 90}" rx="10" fill="#14211f" stroke="var(--ink)"/>`;
      s += `<rect x="${bx + bw / 2 - 26}" y="${top + gap * 14 + 22}" width="52" height="26" rx="5" fill="#b9bcc2"/><text x="${bx + bw / 2}" y="${top + gap * 14 + 40}" text-anchor="middle" font-size="11" fill="#222">USB-C</text>`;
    const draw = (name, i, left) => {
      const y = top + i * gap, r = role[name];
      const x = left ? bx : bx + bw;
      s += `<rect x="${x - (left ? 12 : 0)}" y="${y - 5}" width="12" height="10" fill="${r ? r[1] : '#9aa3a0'}"/>`;
      s += `<text x="${left ? bx + 16 : bx + bw - 16}" y="${y + 4}" text-anchor="${left ? 'start' : 'end'}" fill="#fff">${name}</text>`;
      if (r) {
        const tx = left ? bx - 22 : bx + bw + 22;
        s += `<text x="${tx}" y="${y + 4}" text-anchor="${left ? 'end' : 'start'}" fill="var(--ink)">${r[0]}</text>`;
        s += `<line x1="${left ? bx - 18 : bx + bw + 14}" y1="${y}" x2="${left ? bx - 12 : bx + bw + 18}" y2="${y}" stroke="${r[1]}" stroke-width="2"/>`;
      }
      if (name === 'GND') s += `<text x="${left ? bx - 22 : bx + bw + 22}" y="${y + 4}" text-anchor="${left ? 'end' : 'start'}" fill="var(--muted)">common ground</text>`;
    };
    L.forEach((n, i) => draw(n, i, true)); R.forEach((n, i) => draw(n, i, false));
    s += `<text x="${bx + bw / 2}" y="20" text-anchor="middle" fill="var(--muted)">Top of the board (antenna end)</text></svg>`;
    return s;
  }

  function strip(title, note, pins) {
    return `<div class="stripcard"><h3>${title}</h3><p class="muted">${note}</p><div class="strip">${pins.map(p => `<div class="spin"><b>${p[0]}</b><span style="border-color:${p[2] || 'var(--line)'}">${p[1]}</span></div>`).join('')}</div></div>`;
  }

  function pinHeader() {
    const lines = ['// Recommended ESP32 pin map for the DevKit V1. Keep firmware and wiring identical.'];
    Object.keys(PINS).forEach(k => lines.push(`#define PIN_${k.padEnd(10)} ${PINS[k]}`));
    lines.push('', '// Motor PWM: use 20 kHz, 8-bit. Fix left/right direction in code if one side runs backwards.');
    return lines.join('\n');
  }

  /* ---------------- diagram ---------------- */
  const diagram = `
<svg viewBox="0 0 900 540" role="img" aria-label="Wiring block diagram" style="width:100%;height:auto;font-family:var(--body);font-size:13px">
  <g stroke-width="2.5" fill="none">
    <path d="M120 55 H150" stroke="#d0342c"/><path d="M230 55 H260" stroke="#d0342c"/><path d="M340 55 H440" stroke="#d0342c"/>
    <path d="M380 55 V120" stroke="#d0342c"/>
    <path d="M640 55 H680" stroke="#e0731f"/>
    <path d="M430 142 H680" stroke="#d0342c"/>
    <path d="M380 165 V210" stroke="#d0342c"/>
    <path d="M150 270 H200" stroke="#2b6fd6"/>
    <path d="M380 330 V380" stroke="#2b6fd6"/>
    <path d="M600 410 H620 V80" stroke="#222"/>
    <path d="M600 450 H680" stroke="#222"/>
  </g>
  <g>
    <rect x="10" y="25" width="110" height="60" rx="10" fill="#c9a227"/><text x="65" y="52" text-anchor="middle" fill="#1b1b1b" font-weight="700">Battery</text><text x="65" y="70" text-anchor="middle" fill="#1b1b1b">2-cell 7.4 V</text>
    <rect x="150" y="30" width="80" height="50" rx="10" fill="var(--panel2)" stroke="var(--ink)"/><text x="190" y="60" text-anchor="middle" fill="var(--ink)">Switch</text>
    <rect x="260" y="30" width="80" height="50" rx="10" fill="var(--panel2)" stroke="var(--ink)"/><text x="300" y="60" text-anchor="middle" fill="var(--ink)">Fuse</text>
    <rect x="440" y="25" width="200" height="60" rx="10" fill="#e0561f"/><text x="540" y="60" text-anchor="middle" fill="#fff" font-weight="700">Cytron MDD10A</text>
    <rect x="680" y="25" width="200" height="60" rx="10" fill="#1f7a5c"/><text x="780" y="50" text-anchor="middle" fill="#fff" font-weight="700">4 motors</text><text x="780" y="70" text-anchor="middle" fill="#fff">2 + 2 in parallel</text>
    <rect x="330" y="120" width="100" height="45" rx="10" fill="var(--panel2)" stroke="var(--ink)"/><text x="380" y="148" text-anchor="middle" fill="var(--ink)">Buck 5 V</text>
    <rect x="680" y="115" width="200" height="55" rx="10" fill="#e0561f"/><text x="780" y="148" text-anchor="middle" fill="#fff" font-weight="700">ESP32-CAM</text>
    <rect x="20" y="240" width="130" height="60" rx="10" fill="#e0561f"/><text x="85" y="275" text-anchor="middle" fill="#fff" font-weight="700">RPLIDAR C1</text>
    <rect x="200" y="210" width="360" height="120" rx="12" fill="#1f7a5c"/><text x="380" y="255" text-anchor="middle" fill="#fff" font-weight="700" font-size="16">Raspberry Pi 4</text><text x="380" y="278" text-anchor="middle" fill="#fff">Ubuntu, ROS 2, SLAM, Nav2</text><text x="380" y="304" text-anchor="middle" fill="#d6f3e8">5 V from the buck</text>
    <rect x="260" y="380" width="340" height="100" rx="12" fill="#2f9e8f"/><text x="430" y="420" text-anchor="middle" fill="#fff" font-weight="700" font-size="16">ESP32 DevKit V1</text><text x="430" y="443" text-anchor="middle" fill="#fff">sensors, motors, watchdog</text><text x="430" y="463" text-anchor="middle" fill="#e5fbf6">USB-C to the Pi</text>
    <rect x="680" y="215" width="200" height="260" rx="10" fill="var(--panel2)" stroke="var(--ink)"/>
    <text x="780" y="245" text-anchor="middle" fill="var(--ink)" font-weight="700">Sensors</text>
    <text x="780" y="285" text-anchor="middle" fill="var(--ink)">MQ gas (divider)</text><text x="780" y="315" text-anchor="middle" fill="var(--ink)">DHT22</text><text x="780" y="345" text-anchor="middle" fill="var(--ink)">Soil probe</text><text x="780" y="375" text-anchor="middle" fill="var(--ink)">MPU-6050</text><text x="780" y="405" text-anchor="middle" fill="var(--ink)">Buzzer, LEDs</text><text x="780" y="435" text-anchor="middle" fill="var(--ink)">Servo (optional)</text>
    <text x="410" y="205" fill="var(--muted)" font-size="11">5 V</text>
  </g>
  <text x="10" y="510" fill="var(--muted)">Red: power. Orange: motor power. Blue: USB. Black: ESP32 signal wires.</text>
  <text x="10" y="530" fill="var(--muted)">All grounds join at one point. The Pi is also fed from the buck, not from the motor rail.</text>
</svg>`;

  /* ---------------- render ---------------- */
  const groups = [...new Set(WIRES.map(w => w[0]))];
  let group = 'All';
  const checks = (() => { try { return new Set(JSON.parse(localStorage.getItem('inspection-robot-wiring-v1') || '[]')); } catch (e) { return new Set(); } })();
  const saveChecks = () => { try { localStorage.setItem('inspection-robot-wiring-v1', JSON.stringify([...checks])); } catch (e) { /* ignore */ } };

  function render() {
    const issueHtml = ISSUES.map(i => `<li class="issue ${i[0]}"><span class="pill ${i[0] === 'bad' ? 'high' : i[0] === 'warn' ? 'medium' : 'low'}">${i[0] === 'bad' ? 'Fix first' : i[0] === 'warn' ? 'Check' : 'Note'}</span><div><h3>${i[1]}</h3><p>${i[2]}</p></div></li>`).join('');
    const partsHtml = PARTS.map(p => `<article class="pcard"><img src="${img(p[1])}" alt="${esc(p[0])}" loading="lazy"><div><h3>${p[0]}</h3><p>${p[2]}</p>${p[3] ? `<p class="muted">${p[3]}</p>` : ''}</div></article>`).join('');

    el.innerHTML = `
      <h1 class="page-h">Wiring</h1>
      <p class="lead">How to connect every part of your robot, written from the photos you sent. Start with the checks. Then follow the build order and test after each step.</p>
      <div class="notice"><strong>About the pin numbers.</strong> The project notes do not list the ESP32 pins, so these are recommended defaults for your DevKit V1. If your firmware uses other pins, change them in <code>js/wiring.js</code> or in your sketch so the two match.</div>

      <h2 class="sec">Read this first</h2>
      <ul class="issues">${issueHtml}</ul>

      <h2 class="sec">Safety rules</h2>
      <ul class="facts rules">${RULES.map(r => `<li>${r}</li>`).join('')}</ul>

      <h2 class="sec">Big picture</h2>
      <div class="panel">${diagram}</div>

      <h2 class="sec">Power chain</h2>
      <ol class="steps">${POWER_STEPS.map((s, i) => `<li class="step"><div><h3>${i + 1}. ${s[0]}</h3><p>${s[1]}</p></div></li>`).join('')}</ol>

      <h2 class="sec">ESP32 pin map</h2>
      <p class="muted">Matches the labels on your board. The USB-C port is at the bottom.</p>
      <div class="panel" style="overflow-x:auto">${esp32Svg()}</div>

      <h2 class="sec">Motor driver and motors</h2>
      <div class="stripwrap">
        ${strip('MDD10A signal header', 'Five pins, in the order printed on the board (top to bottom in your photo).', [['GND', 'ESP32 GND', '#222'], ['PWM2', `D${PINS.PWM_R}`, '#e0731f'], ['DIR2', `D${PINS.DIR_R}`, '#e0b21a'], ['PWM1', `D${PINS.PWM_L}`, '#e0731f'], ['DIR1', `D${PINS.DIR_L}`, '#e0b21a']])}
        ${strip('MDD10A screw terminals', 'Left pair on channel 1, right pair on channel 2.', [['Power', 'Battery + and -', '#d0342c'], ['M1A / M1B', 'Left motors', '#2b6fd6'], ['M2A / M2B', 'Right motors', '#2b6fd6']])}
      </div>
      <ul class="facts" style="margin-top:12px">
        <li>The MDD10A accepts 3.3 V logic from the ESP32 and handles 10 A per channel, so two motors per channel is fine.</li>
        <li>Behaviour: DIR picks the direction and PWM sets the speed. Use 20 kHz PWM.</li>
        <li>Motors are 6 V and the pack is up to 8.4 V, so cap the duty at about 70 %.</li>
        <li>Solder 20 AWG wires to each motor tab. Twist each pair.</li>
      </ul>

      <h2 class="sec">Sensor pins</h2>
      <div class="stripwrap">
        ${strip('MPU-6050 (as printed, left to right)', 'Use only the highlighted pins.', [['INT', 'not used'], ['ADO', 'GND', '#222'], ['XCL', 'not used'], ['XDA', 'not used'], ['SDA', `D${PINS.SDA}`, '#2b6fd6'], ['SCL', `D${PINS.SCL}`, '#2b6fd6'], ['GND', 'GND', '#222'], ['VCC', '3V3', '#d0342c']])}
        ${strip('DHT22 module (front, left to right)', 'Pull-up resistor is on the board.', [['-', 'GND', '#222'], ['OUT', `D${PINS.DHT}`, '#2f9e44'], ['+', '3V3', '#d0342c']])}
        ${strip('MQ gas module', 'Read the pin names on the back of your board.', [['VCC', 'VIN (5 V)', '#d0342c'], ['GND', 'GND', '#222'], ['DO', 'not used'], ['AO', `10 k, then D${PINS.MQ_AO}`, '#8a4fd0']])}
        ${strip('MQ divider', '3.3 V at the ESP32 pin.', [['AO', '10 k resistor'], ['Node', `to D${PINS.MQ_AO}`, '#8a4fd0'], ['Node', '20 k to GND', '#222']])}
        ${strip('Soil sensor board (LM393)', 'The probe plugs into the 2-pin socket. Read the pin names on your board.', [['VCC', '3V3', '#d0342c'], ['GND', 'GND', '#222'], ['DO', 'not used'], ['AO', `D${PINS.SOIL_AO}`, '#8a4fd0']])}
        ${strip('ESP32-CAM, flashing', 'Needs a 3.3 V USB-to-serial adapter. Labels are on the back edge of the board.', [['5V', 'Buck 5 V', '#d0342c'], ['GND', 'GND', '#222'], ['U0R', 'Adapter TX', '#2b6fd6'], ['U0T', 'Adapter RX', '#2b6fd6'], ['IO0', 'GND only while flashing', '#e0b21a']])}
      </div>

      <h2 class="sec">Breadboard layout</h2>
      <p class="muted">Use the two half-size boards. Board A holds the ESP32. Board B holds the sensors. Column numbers on board B count from its left end.</p>
      <h3 class="subh">Board A</h3>
      <div class="tablewrap"><table class="wtable"><tbody>${BB_A.map(r => `<tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td></tr>`).join('')}</tbody></table></div>
      <h3 class="subh">Board B</h3>
      <div class="tablewrap"><table class="wtable"><tbody>${BB_B.map(r => `<tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td></tr>`).join('')}</tbody></table></div>

      <h2 class="sec">Build order</h2>
      <p class="muted">Tick each step when its test passes. Your ticks are saved in this browser.</p>
      <ol class="steps">${STEPS.map((s, i) => `
        <li class="step ${checks.has(i) ? 'ok' : ''}">
          <label class="stepchk"><input type="checkbox" data-step="${i}" ${checks.has(i) ? 'checked' : ''} aria-label="Step ${i + 1} done"></label>
          <div><h3>${i + 1}. ${s[0]}</h3><p>${s[1]}</p><p class="test"><strong>Test:</strong> ${s[2]}</p></div>
        </li>`).join('')}</ol>

      <h2 class="sec">Every connection</h2>
      <div class="chips" id="wFilters">${['All', ...groups].map(g => `<button class="chip" aria-pressed="${g === group}" data-g="${g}">${g}</button>`).join('')}</div>
      <div class="tablewrap"><table class="wtable">
        <thead><tr><th>Part</th><th>Pin</th><th>Connects to</th><th>Wire</th><th>Note</th></tr></thead>
        <tbody>${WIRES.filter(w => group === 'All' || w[0] === group).map(w => `<tr><td>${w[0]}</td><td><code>${w[1]}</code></td><td>${w[2]}</td><td><span class="wdot" style="background:${C[w[3]]}"></span>${w[3]}</td><td>${w[4]}</td></tr>`).join('')}</tbody>
      </table></div>

      <h2 class="sec">Parts checked from your photos</h2>
      <div class="pgrid">${partsHtml}</div>

      <h2 class="sec">If something does not work</h2>
      <div class="trouble">${TROUBLE.map(t => `<details><summary>${t[0]}</summary><p>${t[1]}</p></details>`).join('')}</div>

      <h2 class="sec">Pin map for your firmware</h2>
      <pre class="serial" id="pinCode" style="height:auto">${pinHeader()}</pre>
      <p><button class="btn" id="copyPins">Copy pin map</button> <span class="muted" id="copyMsg"></span></p>
    `;
    el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { group = b.dataset.g; render(); });
    el.querySelectorAll('[data-step]').forEach(c => c.onchange = () => { const i = +c.dataset.step; c.checked ? checks.add(i) : checks.delete(i); saveChecks(); c.closest('.step').classList.toggle('ok', c.checked); });
    el.querySelector('#copyPins').onclick = () => {
      const msg = el.querySelector('#copyMsg');
      try { navigator.clipboard.writeText(pinHeader()).then(() => { msg.textContent = 'Copied.'; }, () => { msg.textContent = 'Select the text above and copy it.'; }); }
      catch (e) { msg.textContent = 'Select the text above and copy it.'; }
    };
  }
  render();
})();
