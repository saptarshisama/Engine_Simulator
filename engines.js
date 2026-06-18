window.AVAILABLE_ENGINES = [
    {
        "id": "v8",
        "name": "Cross-Plane V8",
        "path": "engines/v8.html",
        "description": "A classic American V8 with a cross-plane crankshaft and the GM 1-8-4-3-6-5-7-2 firing order.",
        "type": "Piston",
        "specs": { "Layout": "90° V8", "Displacement": "6.2 L", "Redline": "6,500 rpm", "Peak Power": "~520 HP", "Peak Torque": "~420 lb-ft" }
    },
    {
        "id": "i6",
        "name": "Inline-6",
        "path": "engines/inline6.html",
        "description": "A naturally balanced 6-cylinder inline engine renowned for its smoothness and even 120° firing.",
        "type": "Piston",
        "specs": { "Layout": "Inline-6", "Displacement": "3.0 L", "Redline": "7,000 rpm", "Peak Power": "~340 HP", "Peak Torque": "~330 lb-ft" }
    },
    {
        "id": "v12",
        "name": "V12 (60°)",
        "path": "engines/v12.html",
        "description": "The pinnacle of smoothness. 60° bank angle, 120° firing intervals, snakepit exhaust headers.",
        "type": "Piston",
        "specs": { "Layout": "60° V12", "Displacement": "6.5 L", "Redline": "8,200 rpm", "Peak Power": "~700 HP", "Peak Torque": "~480 lb-ft" }
    },
    {
        "id": "radial9",
        "name": "Radial-9 Aviation",
        "path": "engines/radial9.html",
        "description": "9-cylinder air-cooled radial with a master/articulated rod assembly. Fires every 80° of crank.",
        "type": "Radial",
        "specs": { "Layout": "9-cyl Radial", "Displacement": "28 L", "Redline": "2,900 rpm", "Peak Power": "~800 HP", "Peak Torque": "~1,450 lb-ft" }
    },
    {
        "id": "w16",
        "name": "Bugatti W16",
        "path": "engines/w16.html",
        "description": "Legendary 8.0 L quad-turbo W16 with four banks at ±35° / ±55°. 1,500 HP.",
        "type": "W-Config",
        "specs": { "Layout": "W16 Quad-Turbo", "Displacement": "8.0 L", "Redline": "6,800 rpm", "Peak Power": "~1,500 HP", "Peak Torque": "~1,180 lb-ft" }
    },
    {
        "id": "stirling",
        "name": "Stirling Engine",
        "path": "engines/stirling.html",
        "description": "Gamma Stirling with hot & cold cylinders. External combustion, closed helium cycle, ~40% efficiency.",
        "type": "External",
        "specs": { "Layout": "Gamma Stirling", "Cycle": "Closed Helium", "Redline": "1,500 rpm", "Heat Source": "Spirit Lamp", "Efficiency": "~40%" }
    },
    {
        "id": "steam",
        "name": "Steam Engine",
        "path": "engines/steam.html",
        "description": "Double-acting reciprocating steam engine with boiler, crosshead, flywheel and centrifugal governor.",
        "type": "External",
        "specs": { "Layout": "Single-cylinder", "Cycle": "Reciprocating Steam", "Governed": "~280 rpm", "Power": "Crosshead + Crank", "Control": "Centrifugal Gov." }
    }
];
