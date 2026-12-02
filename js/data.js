/* All site content lives here. Edit this file to change lessons, parts, status or team credits. */
window.DATA = {
  team: {
    project: "Autonomous Multi-Sensor Mobile Robot for Facility Inspection",
    dept: "Department of AI & Robotics, Dayananda Sagar University",
    members: ["A Mohammed Inshal Farooque", "Siddharth Kumar", "Arav Niranjan Thalwar", "Basavaraj J"],
    guide: "Prof. Bhavya Lingampalli"
  },

  groups: ["Meet the robot", "Brains and drive", "Senses", "Mission"],

  lessons: [
    {
      id: 1, group: 0, title: "Meet the robot", sub: "One robot, three jobs.",
      body: [
        "The inspection robot patrols a facility on its own and looks for three kinds of problem: a gas leak, equipment that is running too hot, and water on the floor.",
        "Every patrol follows the same loop. It senses the world, decides what it means, moves, and reports. When a reading crosses a limit, the robot logs a hazard with an ID, works out where it is and how bad it is, and lists what the repair team must do first."
      ],
      facts: ["Hazard IDs: G-001 for gas, T-001 for heat, W-001 for water.", "Telemetry streams at 10 Hz from the ESP32 to the computer.", "The robot is a four-wheel (4WD) skid-steer platform, about 610 mm long."],
      quiz: { q: "Which three hazards does the robot look for?", opts: ["Smoke, noise and vibration", "Gas, heat and water", "Dust, light and sound", "Fire, ice and wind"], a: 1, why: "Gas (G), temperature (T) and water (W) are the three hazard classes. Their IDs start with those letters." }
    },
    {
      id: 2, group: 0, title: "Chassis and decks", sub: "Three plates on two rails.",
      body: [
        "The chassis is built from five flat plates: two side rails and three decks. All five fit on one 1220 by 610 mm sheet, so one laser-cut job makes the whole frame. The decks were cut from 3.5 mm acrylic.",
        "Each rail doubles as a motor bracket. The four motors bolt straight onto them, so there is no separate motor mount to design. Deck 1 carries power and drive. Deck 2 carries the computers and most sensors. Deck 3 is a small platform that holds the LiDAR with nothing around it.",
        "Deck 2 is 120 mm shorter than Deck 1 at the front. That leaves an open apron where the gas sensor, the humidity sensor and the soil probe can reach the air and the floor."
      ],
      facts: ["Overall size 610 x 372 x 255 mm, about 3.5 kg estimated.", "Deck heights: Deck 1 at Z 56 mm, Deck 2 at Z 142 mm, Deck 3 at Z 208 mm.", "Eight 25 x 25 mm L-angles join the decks to the rails.", "Acrylic is brittle: use washers and do not overtighten."],
      quiz: { q: "Why is Deck 2 shorter than Deck 1?", opts: ["To save acrylic", "To open a front apron for the gas, humidity and soil sensors", "To make room for the wheels", "So the battery can slide out"], a: 1, why: "The front 120 mm of Deck 1 is left uncovered so the MQ sensor, DHT22 and soil probe can sample air and floor." }
    },
    {
      id: 3, group: 0, title: "Skid steering", sub: "Turn by driving the sides differently.",
      widget: "skid",
      body: [
        "The robot has no steering wheel. The two left wheels run together and the two right wheels run together. To turn, the sides run at different speeds. To spin on the spot, they run in opposite directions.",
        "Forward speed is the average of the two sides. Turn rate is the difference between them divided by the track width. Try it below."
      ],
      facts: ["Wheelbase 350 mm, wheels 65 mm in diameter and 26 mm wide.", "Skid steering scrubs the wheels sideways, so turns are rough on slippery floors."],
      quiz: { q: "Left side +0.3 m/s and right side -0.3 m/s. What does the robot do?", opts: ["Drives straight", "Spins on the spot", "Drives in a wide circle", "Stops"], a: 1, why: "Equal and opposite side speeds give zero forward speed and a pure rotation." }
    },
    {
      id: 4, group: 0, title: "Power", sub: "A 6 V motor on an 8.4 V pack.",
      widget: "power",
      body: [
        "The four JGB37-520 gear motors are rated 6 V. The battery is a 6000 mAh 2-cell lithium pack that reads 7.4 V nominal and 8.4 V fully charged. Feeding the motors the full pack voltage would overdrive them, so the motor controller limits its PWM duty.",
        "The Raspberry Pi and the ESP32 need a steady 5 V. A buck converter steps the pack down. The project notes list a 5 V 5 A buck converter as required, plus a main switch and a fuse."
      ],
      facts: ["Duty cap = motor voltage divided by pack voltage.", "Open item: the charger and BMS on hand are 3S, but the pack is 2S. Match them before charging."],
      quiz: { q: "A 6 V motor runs from an 8.4 V pack. What is the highest safe PWM duty?", opts: ["100 %", "About 71 %", "About 50 %", "About 25 %"], a: 1, why: "6 / 8.4 = 0.714, so cap the duty near 71 % when the pack is full." }
    },
    {
      id: 5, group: 1, title: "Motor driver and watchdog", sub: "If the commands stop, the wheels stop.",
      body: [
        "A motor driver is the power stage between the ESP32 and the motors. The ESP32 pins can only send signals. The driver switches the real current. Your robot uses a Cytron MDD10A: a dual-channel 10 A driver with one PWM pin and one DIR pin per channel. Each channel drives the two motors on one side.",
        "The firmware has a watchdog. Drive commands must keep arriving. If nothing arrives for 0.5 seconds, the firmware sets every motor to zero. That covers a crashed laptop, a dropped cable or a Wi-Fi gap. You can test it in the simulator with the Cut link button."
      ],
      facts: ["Watchdog timeout: 0.5 s.", "On the bench, wheels are lifted off the table for first tests.", "The MDD10A takes 3.3 V logic and 10 A per channel, so two motors per side is fine."],
      quiz: { q: "What happens when drive commands stop arriving for 0.5 s?", opts: ["The robot keeps its last speed", "The robot reverses", "The firmware stops all motors", "The Pi reboots"], a: 2, why: "That is the watchdog: no fresh command means zero speed on every motor." }
    },
    {
      id: 6, group: 1, title: "ESP32 and telemetry", sub: "The real-time brain.",
      widget: "telemetry",
      body: [
        "The ESP32 reads the sensors, drives the motors and talks to the computer. It does the jobs that need steady timing. It does not plan routes.",
        "Ten times a second it prints one line of JSON: a timestamp, the gas, temperature, humidity and wet-floor readings, motion data and the watchdog state. The computer reads those lines, draws graphs and decides when a hazard has started. When it does, it sends an alert back to the ESP32 for the buzzer and LEDs."
      ],
      facts: ["One JSON object per line makes the stream easy to log and parse.", "Alerts go back down the same serial link."],
      quiz: { q: "How often does the ESP32 send a telemetry line?", opts: ["Once a minute", "Once a second", "10 times a second", "Only on a hazard"], a: 2, why: "Telemetry runs at 10 Hz, so each hazard is sampled many times as the robot passes." }
    },
    {
      id: 7, group: 1, title: "Raspberry Pi 4 and ROS 2", sub: "The planner.",
      body: [
        "The Raspberry Pi 4 runs Ubuntu with ROS 2. ROS 2 is a set of small programs that pass messages on named topics. One program publishes the LiDAR scan. One bridges the ESP32 serial data into topics. One watches for hazards. Others handle SLAM (building a map) and Nav2 (planning and following a path).",
        "Splitting the work this way keeps each part simple. The ESP32 reacts in milliseconds. The Pi thinks in tenths of a second."
      ],
      facts: ["The LiDAR publishes /scan at about 10 Hz.", "A teleop node lets you drive from the keyboard for testing.", "A hazard monitor node adds severity and precautions to each hazard it localizes."],
      quiz: { q: "Which board should plan a route around furniture?", opts: ["The ESP32", "The Raspberry Pi 4", "The motor driver", "The DHT22"], a: 1, why: "Mapping and path planning need the Pi's processor and ROS 2. The ESP32 handles timing-critical I/O." }
    },
    {
      id: 8, group: 2, title: "Gas sensing", sub: "Reading an MQ sensor safely.",
      widget: "adc",
      body: [
        "An MQ sensor has a heated element whose resistance changes when gas touches it. The board turns that into a voltage. Two rules matter. First, let it warm up for 10 to 15 minutes before trusting a reading. Second, record a clean-air reading to use as the baseline.",
        "The sensor board can output up to 5 V, but the ESP32 analog pin tolerates only 3.3 V. A 10 k and 20 k resistor divider scales the voltage down by two thirds."
      ],
      facts: ["The project assumes an MQ-2. Check which model is fitted before calibrating.", "Gas levels are compared with the lower explosive limit (LEL). For LPG it is 21,000 ppm.", "An MQ reading is a rough indicator, not a certified gas meter."],
      quiz: { q: "Why is there a 10 k / 20 k divider on the MQ output?", opts: ["To make the sensor more sensitive", "To keep a 5 V output under the ESP32's 3.3 V limit", "To filter noise", "To heat the element"], a: 1, why: "5 V x 20/30 = 3.33 V, which the ESP32 input can take." }
    },
    {
      id: 9, group: 2, title: "Temperature and humidity", sub: "The DHT22 and what a rise means.",
      body: [
        "The DHT22 reports air temperature and relative humidity over one wire. The robot compares each reading with a normal value for the room. The size of the rise matters more than the raw number.",
        "A rule of thumb says insulation and electronics age about twice as fast for every 10 degrees of extra heat. The reports use that to show an ageing factor: 2 raised to the power of (rise divided by 10)."
      ],
      facts: ["Severity uses either the peak (50 and 60 C) or the rise (15 and 30 C).", "A 20 C rise gives an ageing factor of 4."],
      quiz: { q: "Using the ageing rule, what is the factor for a 20 C rise?", opts: ["2", "4", "10", "20"], a: 1, why: "2^(20/10) = 2^2 = 4." }
    },
    {
      id: 10, group: 2, title: "Wet floor detection", sub: "A probe that touches the floor.",
      body: [
        "A soil-moisture probe makes a good wet-floor sensor. It reads high in air, lower when wet. Calibrate it with the probe dry and then in water, and store both values.",
        "The probe sits at the front so it touches a wet patch before the wheels reach it. In the first design, a small servo lifted it clear of the floor while driving and lowered it to sample. A fixed bracket is the simpler alternative."
      ],
      facts: ["The robot measures how far it drives while the probe stays wet. That length gives the wet area.", "A wet patch also raises humidity nearby."],
      quiz: { q: "Why mount the probe at the front?", opts: ["It looks better", "It reaches the water before the wheels do", "It stays cooler", "It shields the LiDAR"], a: 1, why: "Detecting the patch first leaves time to log it and avoid driving through more of it." }
    },
    {
      id: 11, group: 2, title: "Motion sensing", sub: "The MPU-6050 and dead reckoning.",
      body: [
        "The MPU-6050 is a small chip with an accelerometer and a gyroscope, connected over I2C. It sits near the centre of the robot and reports tilt, shake and turn rate.",
        "These motors have no encoders. The bench software therefore estimates position from the speed it commanded, called dead reckoning. It drifts. The LiDAR and SLAM give a much better position once the Pi is running."
      ],
      facts: ["Dead-reckoned x and y are approximate.", "The gyroscope helps check that a turn really happened."],
      quiz: { q: "Why is a dead-reckoned position only approximate?", opts: ["The wheels slip and errors add up", "The ESP32 is too slow", "The IMU is broken", "The map is wrong"], a: 0, why: "With no wheel encoders, speed is assumed from commands. Slip and small errors accumulate over time." }
    },
    {
      id: 12, group: 2, title: "Seeing with LiDAR", sub: "360 degrees of distance.",
      widget: "lidar",
      body: [
        "The RPLIDAR C1 spins a laser and measures the distance to whatever it hits. One sweep makes a ring of points that outlines the walls and obstacles. It sweeps about ten times a second.",
        "It sits alone on Deck 3 so no other part blocks the beam. The SLAM software joins many sweeps into a map and works out where the robot is on it."
      ],
      facts: ["The scan plane is about 242 mm above the floor (assumed, to be measured).", "Keep cables and posts out of the scan plane."],
      quiz: { q: "Why is the LiDAR on its own top deck?", opts: ["So it stays cool", "So nothing blocks its 360 degree view", "So it is easy to unplug", "To balance the robot"], a: 1, why: "Any part at the scan height creates a blind spot in the map." }
    },
    {
      id: 13, group: 2, title: "Camera", sub: "Let a person see the hazard.",
      body: [
        "The ESP32-CAM is a small camera board that streams video. It stands upright at the front of Deck 2. The sensors say that a hazard exists. The camera lets a person look at it and decide.",
        "Its lens height is an assumed value, so measure it before printing the mount."
      ],
      facts: ["The camera is a human aid. Hazard detection does not depend on it."],
      quiz: { q: "What is the camera mainly for?", opts: ["Measuring gas", "Letting an operator look at the hazard", "Powering the robot", "Driving the motors"], a: 1, why: "Sensors detect and measure. The camera gives the human context." }
    },
    {
      id: 14, group: 3, title: "Detecting a hazard", sub: "Start, track, finish.",
      body: [
        "A hazard is an event with a start and an end. It starts when a reading crosses its limit. While it lasts, the software records each reading, the position and the distance driven. It ends when the reading falls back under the limit for a short time, which prevents flicker.",
        "The hazard's location is the position of the peak reading. Each event gets an ID: G for gas, T for temperature, W for water, then a running number."
      ],
      facts: ["Gas, heat and water each have their own limit.", "The simulator uses these same steps on its sensor readings."],
      quiz: { q: "Where is a hazard placed on the map?", opts: ["Where the event started", "Where the reading peaked", "Where the robot started the patrol", "At the dock"], a: 1, why: "The peak reading is closest to the source, so that is where the hazard is placed." }
    },
    {
      id: 15, group: 3, title: "Loss estimation", sub: "How much was lost?",
      widget: "loss",
      body: [
        "The panel asked for a loss estimate for every anomaly. The robot has no way to measure volume directly, so it uses the path it drove while the reading was above the limit. It treats that path as the diameter of a circle and uses the circle as the affected area.",
        "For gas, the cloud is assumed one metre deep. Leaked volume is the extra concentration above normal multiplied by the cloud volume. For water, the volume is the area multiplied by a 2 mm film."
      ],
      facts: ["These are estimates for triage, not measurements.", "Prices are set in one config so cost can be added."],
      quiz: { q: "How does the robot get the affected area?", opts: ["From the camera image", "From the path length above the limit, as a circle's diameter", "From the battery level", "It asks the operator"], a: 1, why: "Path length above the limit becomes a diameter, and the area is pi x (d/2)^2." }
    },
    {
      id: 16, group: 3, title: "Severity and precautions", sub: "What the repair team does next.",
      body: [
        "Each hazard gets a severity of Low, Medium or High. Gas uses percent of LEL: 10 percent and 20 percent are the break points. Temperature uses the peak (50 and 60 C) or the rise (15 and 30 C). Water uses the area (0.5 and 2 square metres).",
        "Each report then lists what to do before the repair, during it, and after it, plus the protective equipment needed. For gas that starts with removing ignition sources and ventilating. For heat it starts with isolating power. For water it starts with marking the area and checking for live circuits.",
        "That finishes the course. Open the simulator and run the patrol route to see all of it work together."
      ],
      facts: ["Severity comes from numbers, so two people reading the same data get the same answer.", "Precautions are guidance. A qualified engineer decides how to proceed."],
      quiz: { q: "A gas peak is 15 % of LEL. What severity is it?", opts: ["Low", "Medium", "High", "None"], a: 1, why: "Below 10 % is Low, 10 to 20 % is Medium, above 20 % is High." }
    }
  ],

  components: [
    { name: "Raspberry Pi 4", role: "Compute", what: "Runs Ubuntu, ROS 2, SLAM and Nav2. Reads the LiDAR and the ESP32 serial stream.", where: "Deck 2, rear", lesson: 7, tab: "Pi" },
    { name: "ESP32 DevKit", role: "Compute", what: "Reads the sensors, drives the motor driver, runs the watchdog and prints 10 Hz JSON telemetry.", where: "Deck 2, centre", lesson: 6, tab: "ESP32" },
    { name: "ESP32-CAM", role: "Sensing", what: "Small camera board that streams video so an operator can inspect a hazard.", where: "Deck 2, front, upright", lesson: 13, tab: "Camera" },
    { name: "RPLIDAR C1", role: "Sensing", what: "360 degree laser scanner, about 10 sweeps per second. Feeds /scan to SLAM.", where: "Deck 3, top centre", lesson: 12, tab: "LiDAR" },
    { name: "MQ gas sensor", role: "Sensing", what: "Heated sensor for combustible gas. Needs warm-up and a clean-air baseline. MQ-2 assumed.", where: "Deck 1 front apron", lesson: 8, tab: "MQ" },
    { name: "DHT22", role: "Sensing", what: "Air temperature and relative humidity on a single wire.", where: "Deck 1 front apron", lesson: 9, tab: "DHT22" },
    { name: "Soil moisture probe", role: "Sensing", what: "Doubles as a wet-floor sensor. Calibrate dry and wet.", where: "Front, near the floor", lesson: 10, tab: "Soil" },
    { name: "MPU-6050", role: "Sensing", what: "Accelerometer and gyroscope over I2C. Reports tilt, shake and turn rate.", where: "Deck 2, centre", lesson: 11, tab: "IMU" },
    { name: "JGB37-520 gear motor x4", role: "Drive", what: "6 V, 200 rpm gear motors bolted straight onto the side rails.", where: "Side rails, at each wheel", lesson: 3, tab: "Motor" },
    { name: "Wheels, 65 mm x4", role: "Drive", what: "65 mm diameter, 26 mm wide. Wheelbase 350 mm. Check the hub fits the 6 mm D-shaft.", where: "Both sides", lesson: 3, tab: "Wheel" },
    { name: "Motor driver", role: "Drive", what: "Switches motor current from ESP32 signals. Cytron MDD10A, dual channel 10 A, one channel per side.", where: "Deck 1", lesson: 5, tab: "Driver" },
    { name: "Battery pack with BMS", role: "Power", what: "6000 mAh 2-cell lithium pack, 7.4 V nominal, 8.4 V full, already protected. Needs a 2-cell 8.4 V charger.", where: "Deck 1, slides out", lesson: 4, tab: "Battery" },
    { name: "5 V buck converter", role: "Power", what: "Steps the pack down to a steady 5 V for the Pi and ESP32. 5 A is required.", where: "Deck 1", lesson: 4, tab: "Buck" },
    { name: "Side rails x2", role: "Structure", what: "610 x 52 mm acrylic plates. Each is also the motor bracket.", where: "Left and right", lesson: 2, tab: "Rail" },
    { name: "Decks x3", role: "Structure", what: "Power and drive, compute and sensing, LiDAR. 3.5 mm acrylic, joined by standoffs and L-angles.", where: "Z 56, 142, 208 mm", lesson: 2, tab: "Deck" }
  ],

  status: [
    { title: "Done", cls: "good", items: ["Parts purchased, CAD model and STL files made", "Simulation in CoppeliaSim on an existing environment", "Loss estimation and repair precautions coded, with unit tests", "Chassis plates laser-cut in 3.5 mm acrylic", "Pi 4 has Ubuntu, ROS 2, SLAM, Nav2 and Python installed"] },
    { title: "To verify on the hardware", cls: "warn", items: ["Pack is 2-cell but the charger (12.6 V) and BMS board are 3-cell; Deans plug vs XT60; buck converter not seen", "6 mm hub fit for the 65 mm wheels", "LiDAR hole pattern and scan-plane height", "Motor hole orientation and body length", "ESP32-CAM, MQ and DHT22 mounting sizes"] },
    { title: "Still to do", cls: "bad", items: ["Buy standoffs (fallback is M4 threaded rod)", "Assemble the chassis and wire it", "Run the full firmware and ROS 2 stack on the robot", "Train the Random Forest hazard classifier on collected data"] }
  ]
};
