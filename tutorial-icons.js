"use strict";

// Local artwork for Buildings 14 and Modelica 4.1. Coordinates match the
// port grid in WireRouter: left, right, bottom, top at the default rotation.
// Keep the instrument faces upright while the pipes and leads rotate.
const tutorialIcons = (() => {
  const path = (style, d, upright = false) => ({className:"icon-" + style, d, upright});
  const face = (style, d) => path(style, d, true);
  const frame = "M28 0 H92 Q96 0 96 4 V68 Q96 72 92 72 H28 Q24 72 24 68 V4 Q24 0 28 0 Z";
  const disk = "M24 36 A36 36 0 1 0 96 36 A36 36 0 1 0 24 36 Z";
  const control = path("control",frame);
  const wire = d => path("control-line",d);
  const ink = d => face("feedback",d);
  const metal = d => path("metal",d);
  const pipe = path("water-line","M24 36 H96");
  const axis = face("axis","M35 12 V59 H85 M32 16 L35 11 L38 16 M81 56 L86 59 L81 62");
  const drop="M60 14 C56 23 44 34 44 44 A16 16 0 0 0 76 44 C76 34 64 23 60 14 Z";
  const motor = [path("fan",disk),path("white","M43 17 L79 36 L43 55 Z")];
  const not = [path("logic",frame),path("boolean","M24 36 H39 M79 36 H96"),
    path("gate","M39 16 L71 36 L39 56 Z M71 36 A5 5 0 1 0 81 36 A5 5 0 1 0 71 36 Z")];
  const gates = [path("logic",frame),path("boolean","M24 36 H32 V27 H46 M60 72 V60 H32 V45 H46 M75 36 H96")];
  const step = path("state",frame);
  const active = path("switch","M60 49 V72");
  const stateDot = path("state-dot","M50 36 A10 10 0 1 0 70 36 A10 10 0 1 0 50 36 Z");
  const icons = {
    thermalResistor: [
      path("detail","M24 36 H35 M85 36 H96"),
      metal("M35 0 H85 V72 H35 Z"),
      path("resistance","M35 36 H40 L45 23 L53 49 L61 23 L69 49 L76 36 H85")
    ],
    heatCapacitor: [
      path("flow","M24 36 H47"),
      metal("M48 0 H96 V72 H48 L30 57 V15 Z"),
      path("shadow","M30 15 L48 0 V72 L30 57 Z"),
      path("highlight","M56 10 H86 M56 15 H86"),
      path("terminal","M36 30 H47 V42 H36 Z")
    ],
    heatInput: [
      wire("M24 36 H35"),path("signal","M32 30 L42 36 L32 42 Z"),
      path("flow","M27 15 H67 M42 36 H67 M27 57 H67 M85 36 H96"),
      path("terminal","M61 8 L73 15 L61 22 Z M61 29 L73 36 L61 43 Z M61 50 L73 57 L61 64 Z M76 0 H85 V72 H76 Z")
    ],
    temperatureInput: [
      path("temperature",frame),wire("M24 36 H52"),
      path("terminal","M52 30 L63 36 L52 42 Z"),path("flow","M63 36 H96"),
      face("probe-detail","M37 45 V62 M49 45 L37 54 L49 62")
    ],
    waterProbe: [
      pipe,wire("M60 54 V72"),path("probe","M54 51 V6 A6 6 0 0 1 66 6 V51 C76 58 71 72 60 72 S44 58 54 51 Z"),
      path("terminal","M56 52 V20 H64 V52 A9 9 0 1 1 56 52 Z"),
      path("probe-detail","M41 12 H50 M45 20 H50 M41 28 H50"),
      {...path("probe-detail","M72 13 H85 M78.5 13 V26"),pivot:"78.5 19.5"}
    ],
    waterPump: [...motor,path("pump-hub","M50 36 A5 5 0 1 0 60 36 A5 5 0 1 0 50 36 Z")],
    presetPump: [...motor,path("light-line","M60 6 A30 30 0 1 1 59.99 6")],
    pressureFan: [...motor,face("light-line","M49 58 Q60 48 71 58 M60 54 L66 49")],
    radiator: [
      pipe, path("flow","M60 0 V16 M60 56 V72"),
      path("radiator","M31 14 H89 V58 H31 Z"),
      ...[34,46,58,70,82].map(x=>path("fin","M"+x+" 11 h5 v50 h-5 Z")),
      path("highlight","M37 18 V53 M49 18 V53 M61 18 V53 M73 18 V53 M85 18 V53")
    ],
    heater: [
      path("exchanger",frame),pipe,wire("M60 58 V72"),
      path("hot","M31 8 H89 L60 32 Z"),path("blue","M31 64 H89 L60 40 Z"),
      path("light-line","M47 16 H55 M51 12 V20 M47 57 H55")
    ],
    boiler: [
      path("exchanger",frame),pipe,wire("M60 62 V72"),path("flow","M60 0 V10"),
      face("boiler-shell","M37 11 H83 V60 H37 Z"),
      face("hot","M60 55 C37 52 50 35 54 30 Q54 37 59 38 Q65 30 60 16 C84 34 78 54 60 55 Z"),
      face("sun","M60 55 Q49 51 61 39 Q73 52 60 55 Z")
    ],
    junction: [
      metal(disk),path("pipe-body","M24 26 H96 V46 H70 V72 H50 V46 H24 Z"),
      path("light-line","M30 36 H90 M60 36 V65"),path("hub","M54 36 A6 6 0 1 0 66 36 A6 6 0 1 0 54 36 Z")
    ],
    threeWay: [
      pipe,path("water-line","M60 36 V72"),wire("M60 0 V36"),
      path("valve","M30 20 L60 36 L30 52 Z M90 20 L60 36 L90 52 Z"),
      path("valve-dark","M44 65 L60 36 L76 65 Z"),metal("M48 5 H72 V17 H48 Z")
    ],
    damper: [
      path("pipe-body","M24 13 H96 V59 H24 Z"),wire("M60 36 V72"),
      path("blade","M31 52 L86 16 L89 21 L34 57 Z"),
      metal("M55 36 A5 5 0 1 0 65 36 A5 5 0 1 0 55 36 Z"),
      path("detail","M31 13 V0 H89 V13")
    ],
    airBoundary: [
      path("dark",disk),face("light-line","M36 27 Q42 20 50 27 T64 27 T78 27 Q86 26 82 20 M36 37 H78 Q88 37 82 44 M39 47 Q45 40 53 47 T67 47")
    ],
    solarBus: [
      path("bus","M24 36 L33 0 H87 L96 36 L87 72 H33 Z"),
      face("solar","M49 30 A11 11 0 1 0 71 30 A11 11 0 1 0 49 30 Z M60 10 V15 M60 45 V50 M40 30 H45 M75 30 H80 M46 16 L49 19 M71 41 L74 44 M46 44 L49 41 M71 19 L74 16"),
      face("bus-dots","M46 59 H47 M59 59 H60 M72 59 H73")
    ],
    schedule: [
      control,axis,face("table","M44 10 H85 V33 H44 Z"),
      face("detail","M44 18 H85 M44 25 H85 M57 10 V33 M71 10 V33"),
      ink("M35 51 H50 V40 H68 V51 H84")
    ],
    line: [
      control,axis,ink("M36 47 H46 L74 20 H85"),
      face("threshold","M46 47 V59 M74 20 V59"),
      face("signal","M42 47 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M70 20 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0")
    ],
    pid: [
      control,axis,face("threshold","M35 21 H86"),
      ink("M36 54 H42 C48 53 45 9 57 13 S63 27 72 22 Q77 20 85 21"),
      face("probe-detail","M63 51 V35 H69 A4 4 0 0 1 69 43 H63 M78 35 H86 M82 35 V51 M78 51 H86")
    ],
    gain: [path("control","M24 0 L96 36 L24 72 Z"),{...path("feedback","M42 23 V49 M55 30 L42 40 L55 49"),pivot:"49 36"}],
    constant: [control,axis,ink("M36 33 H84")],
    cdlNot:not, mslNot:not,
    andGate:[...gates,path("gate","M42 16 H57 A20 20 0 0 1 57 56 H42 Z")],
    orGate:[...gates,path("gate","M39 16 Q66 14 81 36 Q66 58 39 56 Q54 36 39 16 Z")],
    greater:[path("logic",frame),ink("M48 18 L75 36 L48 54"),face("switch","M82 14 V58")],
    less:[path("logic",frame),ink("M72 18 L45 36 L72 54"),face("switch","M38 14 V58")],
    stateGraphRoot: [
      step,path("state-line","M60 25 V35 M41 43 V35 H79 V43"),
      path("state-box","M49 8 H71 V25 H49 Z M31 43 H51 V62 H31 Z M69 43 H89 V62 H69 Z")
    ],
    alternative: [
      path("state-rail","M24 0 H32 V72 H24 Z M88 0 H96 V72 H88 Z"),
      path("state-line","M32 36 H44 V14 H76 V36 H88 M44 36 V58 H76 V36 M60 0 V14 M60 58 V72"),
      path("state-arrow","M55 8 L66 14 L55 20 Z M55 52 L66 58 L55 64 Z")
    ],
    transition: [
      path("state-line","M24 36 H96 M60 0 V72"),
      path("state-rail","M55 8 H65 V64 H55 Z"),
      path("boolean","M60 72 V54"),path("gate","M55 54 A5 5 0 1 0 65 54 A5 5 0 1 0 55 54 Z")
    ],
    Step:[step,stateDot],
    StepWithSignal:[step,stateDot,active],
    InitialStepWithSignal:[step,path("state-line","M31 7 H89 V65 H31 Z"),stateDot,active]
  };

  // CDL uses grey for open-loop examples and white for closed-loop control.
  const controls = {
    BoilerReturn: [
      face("boiler-shell","M42 10 H78 V44 H42 Z"),
      face("hot","M60 40 Q47 39 60 17 Q74 39 60 40 Z"),
      face("sun","M55 39 L60 29 L65 39 Z")
    ],
    RadiatorSupply: [
      face("valve","M35 12 L60 25 L35 38 Z M85 12 L60 25 L85 38 Z"),
      face("valve-dark","M48 44 L60 25 L72 44 Z")
    ],
    SystemOnOff: [
      ink("M60 9 V25 M51 15 A16 16 0 1 0 69 15")
    ],
    EquipmentOnOff: [
      face("fan","M35 27 A12 12 0 1 0 59 27 A12 12 0 1 0 35 27 Z"),
      face("white","M43 20 L54 27 L43 34 Z"),
      face("hot","M73 40 Q56 40 74 12 Q94 40 73 40 Z"),
      face("sun","M69 39 L74 30 L79 39 Z")
    ]
  };
  for (const [type, glyph] of Object.entries(controls)) {
    icons[type] = [control, ...glyph, ink("M42 49 H78 V60 H42 V49"),face("signal","M65 55 L55 60 L65 65 Z")];
    icons["OpenLoop"+type] = [path("logic",frame), ...glyph, ink("M40 55 H72 M67 49 L74 55 L67 61")];
  }
  const exchanger = [metal("M32 8 H88 V64 H32 Z"),path("water-line","M24 36 H96 M60 0 V72")];
  const valve = [pipe,wire("M60 36 V63"),path("valve","M29 20 L91 52 V20 L29 52 Z"),path("valve-dark","M60 36 L91 52 V20 Z"),metal("M45 58 H75 V72 H45 Z"),path("detail","M40 0 V14 H81")];
  const meter = [control,axis];
  const power = [control,face("fan","M62 10 H77 L63 31 H77 L45 64 L55 41 H42 Z")];
  Object.assign(icons,{
    plantFan:motor,pressurePump:[...icons.waterPump,path("highlight","M46 57 L53 47 L60 57 Z")],condenserPump:icons.waterPump,
    serverRoom:[control,metal("M36 9 H84 V63 H36 Z"),ink("M36 27 H84 M36 45 H84 M43 18 H51 M43 36 H51 M43 54 H51")],
    expansionVessel:[pipe,metal("M36 24 A24 24 0 0 1 84 24 V48 A24 24 0 0 1 36 48 Z"),path("fan","M37 36 H83 V48 A23 21 0 0 1 37 48 Z")],
    dryCoil:[...exchanger,path("white","M40 16 L46 56 L53 16 L60 56 L67 16 L74 56 L80 16")],
    economizer:[...exchanger,ink("M37 29 H80 L73 22 M83 43 H40 L47 50")],
    electricEIR:[...exchanger,face("white","M44 35 A16 16 0 1 0 76 35 A16 16 0 1 0 44 35 Z"),ink("M60 22 V48 M49 28 L71 42 M49 42 L71 28")],
    linearValve:[...valve,wire("M44 11 L77 1")],equalValve:[...valve,wire("M44 11 Q70 11 77 1")],
    towerData:[control,ink("M34 14 H86 V58 H34 Z M34 28 H86 M34 43 H86 M51 14 V58 M68 14 V58")],
    yorkTower:[pipe,wire("M60 0 V9 M60 62 V72"),metal("M39 9 H81 Q71 33 92 62 H28 Q49 33 39 9 Z"),path("water-line","M42 39 H78 M47 45 V53 M60 45 V53 M73 45 V53")],
    wseControl:[...meter,ink("M40 47 H57 V22 H80 M77 27 L81 22 L77 17")],
    chillerSwitch:[...meter,ink("M41 49 H72 V22 H47 V49 M65 16 L71 22 L65 27")],
    resetCurve:[...meter,ink("M37 49 L58 19 H82 M37 19 H58 L82 49")],
    trimRespond:[control,ink("M42 50 V21 H53 Q69 21 62 35 H42 M70 21 H82 M76 21 V50 M70 50 H82")],
    plantFeedback:[control,ink("M41 36 A19 19 0 1 0 79 36 A19 19 0 1 0 41 36 Z M51 36 H69 M60 55 V72")],
    kMinusU:[control,ink("M37 22 V49 M50 22 L37 36 L50 49 M56 36 H66 M72 29 V45 Q83 55 83 43 V29")],
    mslGreater:icons.greater,mslOr:icons.orGate,
    energyIntegral:[control,ink("M78 16 Q62 4 60 35 T42 56")],
    towerApproach:[...meter,ink("M41 49 L58 18 L75 49 Z")],itPower:power,hvacPower:power
  });
  const electric = path("control-line","M24 36 H96");
  const load = [control,wire("M24 36 H39 V26 H81 V46 H39 V36 M81 36 H96")];
  Object.assign(icons,{
    discreteTrim:[control,axis,ink("M36 52 H47 V41 H58 V30 H69 V19 H83")],
    plantLoad:[control,metal("M35 10 H59 V62 H35 Z"),ink("M35 23 H59 M35 36 H59 M35 49 H59 M79 13 L65 37 H76 L69 59 L87 31 H76 Z")],
    windTurbine:[control,ink("M60 31 L56 64 H64 Z"),face("fan","M60 32 Q51 17 60 5 L63 31 Q79 30 86 45 L61 35 Q54 50 34 45 Z")],
    solarArray:[control,face("sun","M43 5 A9 9 0 1 0 43 23 A9 9 0 1 0 43 5 Z"),
      face("fan","M43 27 H80 L90 61 H31 Z"),face("white","M39 38 H83 M35 49 H86 M54 27 L51 61 M68 27 L71 61")],
    battery:[control,ink("M35 17 H81 V55 H35 Z M81 29 H86 V43 H81 M42 35 H53 M47 30 V40 M64 35 H75")],
    batteryControl:[control,ink("M36 25 H81 L73 17 M81 25 L73 33 M84 48 H39 L47 40 M39 48 L47 56")],
    acdc:[control,ink("M24 72 L96 0 M34 16 H60 M34 23 H60 M59 51 Q65 37 72 51 T86 51")],
    grid:[path("control",disk),electric,ink("M36 36 Q48 2 60 36 T84 36")],
    dcLoad:[...load,ink("M49 12 H71 M49 18 H71")],
    acLoad:[...load,ink("M44 15 Q52 1 60 15 T76 15")]
  });
  const request = path("integer",frame);
  Object.assign(icons,{
    g36Plant:[control,metal("M32 14 H88 V32 H32 Z M32 40 H88 V58 H32 Z"),
      face("fan","M42 23 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 M42 49 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0"),
      ink("M61 23 H81 M61 49 H81")],
    coilValve:[...valve,wire("M44 11 L77 1")],airMixer:[metal(disk),path("air-line","M24 36 H96 M60 36 V72 M83 29 L91 36 L83 43"),path("hub","M55 36 A5 5 0 1 0 65 36 A5 5 0 1 0 55 36 Z")],
    airSink:[path("dark",disk),face("light-line","M39 36 H81 M52 24 L40 36 L52 48")],
    outdoorFlow:[...motor,path("air-line","M50 36 H68 M61 30 L68 36 L61 42")],
    returnFlow:[path("fan",disk),path("white","M80 12 L34 36 L80 60 Z")],
    trueDelay:[path("logic",frame),ink("M34 30 H46 V14 H81 M34 56 H65 V40 H81 M46 36 H65 M59 31 L65 36 L59 41")],
    integerSource:[request,axis,ink("M36 34 H82")],
    integerSwitch:[request,wire("M24 36 H43 M60 72 V56 M78 36 H96"),ink("M43 36 L77 36 M60 56 L69 47 M60 0 V16")],
    requestThreshold:icons.greater
  });
  const room=[path("control",frame),ink("M33 35 L60 10 L87 35 M40 30 V61 H80 V30 M49 40 H61 V52 H49 Z M68 61 V39 H76 V61")];
  Object.assign(icons,{
    fcuZone:room,fcuOccupancy:icons.schedule,fcuTimer:icons.trueDelay,
    fcuWeather:[path("weather",frame),face("sun","M35 25 A14 14 0 1 0 63 25 A14 14 0 1 0 35 25 Z"),
      face("cloud","M40 55 Q23 46 40 35 Q45 15 66 28 Q80 21 83 38 Q100 49 80 55 Z")],
    fcuShade:[control,wire("M24 36 H53 V16 H86 M53 36 H96 M53 36 V56 H86")],
    fcuLoad:[control,axis,ink("M36 56 H48 V23 H60 V29 H67 V14 H76 V52 H86")],
    fcuMatrix:[control,ink("M46 14 H39 V58 H46 M74 14 H81 V58 H74 M49 24 H71 M49 36 H71 M49 48 H61")],
    fcuGain:icons.gain,fcuSetpoint:icons.constant,
    fcuWater1:[path("fan",disk),face("white",drop)],
    fcuWater3:[path("fan",disk),face("white",drop),face("pipe","M52 40 V50 M60 40 V50 M68 40 V50")]
  });
  for (const mode of ["None","WaterBased","Electric"]) {
    icons["fcuControl"+mode]=[control,axis,ink("M36 49 H42 L51 20 H66 L76 45 H85 M36 35 H85")];
    icons["fcu"+mode]=[path("metal",frame),path("fan","M32 12 H43 V60 H32 Z"),
      path("white","M58 36 A16 16 0 1 0 90 36 A16 16 0 1 0 58 36 Z"),
      path("fan","M67 24 L85 36 L67 48 Z"),
      ...(mode==="None"?[]:[path("hot",mode==="WaterBased"?"M46 12 H55 V60 H46 Z":"M50 12 L56 12 L51 31 H57 L45 60 L49 38 H44 Z")])];
  }
  const vav=[path("metal",frame),path("white","M27 14 H93 V58 H27 Z"),
    path("fan","M40 18 H46 V54 H40 Z"),path("hot","M49 18 H55 V54 H49 Z"),
    path("fan","M59 36 A15 15 0 1 0 89 36 A15 15 0 1 0 59 36"),
    path("white","M69 25 L85 36 L69 47 Z"),ink("M27 36 H38 M29 24 L37 48")];
  const floor=[control,ink("M30 8 H90 V64 H30 Z M46 24 H74 V48 H46 Z M30 8 L46 24 M90 8 L74 24 M30 64 L46 48 M90 64 L74 48")];
  Object.assign(icons,{
    szVav:vav,szZone:room,szWeather:icons.fcuWeather,ahuWeather:icons.fcuWeather,
    szController:icons.fcuControlWaterBased,ahuWeatherBus:icons.solarBus,ahuFeedback:icons.plantFeedback,
    ahuBoolean:[control,axis,ink("M35 49 H53 V22 H85")],ahuEnergy:[control,ink("M76 14 H43 L63 36 L43 58 H76")],
    mzFloor:floor,mzASHRAE2006:[...vav,ink("M28 6 H92")],mzGuideline36:[...vav,ink("M28 9 H40 L47 3 H63 L70 9 H92")],
    ahuPressure:[path("metal",disk),face("white","M34 36 A26 26 0 1 0 86 36 A26 26 0 1 0 34 36"),
      ink("M40 36 A20 20 0 0 1 80 36 M60 36 L71 20 M52 47 H68")],

    ahuAir2:icons.airBoundary,ahuAir3:icons.airBoundary,ahuWater:icons.fcuWater1
  });
  // Buildings 14 equipment. Local axes are centred at (60,36); the outline
  // rotates with the ports, while instrument scales keep their reading direction.
  const water = d=>path("pipe",d), air = d=>path("air-line",d);
  const housing = d=>path("exchanger",d), white = d=>path("white",d);
  const shine = d=>path("highlight",d), red = d=>path("flow",d);

  const reservoir=[path("fan",disk),face("white",drop),face("pipe","M49 43 Q49 51 56 54")];
  const source=(isWater)=>[path("fan",disk),white("M81 14 L39 36 L81 58 Z"),
    path(isWater?"cold-line":"air-line","M56 36 H74 M63 30 L56 36 L63 42")];
  const resistance=(line)=>[line("M24 36 H96"),housing("M32 0 H88 V72 H32 Z"),
    shine("M34 5 H86 M34 67 H86"),white("M33 23 L60 32 L87 23 V49 L60 40 L33 49 Z"),
    line("M32 36 H88"),metal("M30 19 H36 V53 H30 Z M84 19 H90 V53 H84 Z")];
  const shaft=[wire("M60 0 V14"),metal("M45 3 H75 V16 H45 Z"),shine("M47 6 H73")];
  const vents=housing("M36 0 H84 V72 H36 Z");
  const fins=shine("M41 4 V68 M48 4 V68 M56 4 V68 M64 4 V68 M72 4 V68 M79 4 V68");
  const probe=(line)=>[line("M24 36 H96"),wire("M60 0 V9"),
    path("probe","M54 48 V15 A6 6 0 0 1 66 15 V48 Q73 51 73 59 A13 13 0 0 1 47 59 Q47 51 54 48 Z"),
    path("sensor","M57 51 V24 H63 V51 A9 9 0 1 1 57 51 Z"),
    path("detail","M43 15 H52 M47 21 H52 M43 27 H52 M47 33 H52 M43 39 H52")];
  const wet=[vents,fins,water("M24 24 H74 V34 H46 V42 H78 V24 H96"),
    air("M24 48 H96 M87 43 L94 48 L87 53"),
    ...[46,60,74].map(x=>path("pipe-body",`M${x} 52 q-9 14 0 15 q9 -1 0 -15Z`))];
  const chiller=[wire("M60 0 V14 M60 58 V72"),
    metal("M34 10 H86 V30 H34 Z M34 42 H86 V62 H34 Z"),
    shine("M36 13 H84 M36 45 H84"),red("M24 24 H43 L48 17 L54 24 L60 17 L66 24 L72 17 L77 24 H96"),
    water("M24 48 H43 L48 55 L54 48 L60 55 L66 48 L72 55 L77 48 H96"),
    path("detail","M42 30 V42 M78 30 V42"),path("valve","M34 32 L50 40 V32 L34 40 Z"),
    path("fan","M70 36 A8 8 0 1 0 86 36 A8 8 0 1 0 70 36 Z"),white("M73 39 L78 31 L83 39 Z")];
  const fan=mark=>[
    path("fan",disk),
    white("M55 11 L91 36 L55 61 Z"),shine(mark)];
  const pump=(variable)=>[path("fan",disk),white("M39 16 L90 36 L39 56 Z"),
    ...(variable?[path("resistance","M34 62 L86 10 M71 10 H86 V25"),wire("M60 0 V7")]:[])];
  const tower=[water("M24 36 H42 M60 60 V72"),wire("M84 0 V8 H76 M60 0 V8 M96 36 H81"),
    metal("M37 12 H83 Q72 32 91 63 H29 Q48 32 37 12 Z"),shine("M44 16 Q48 32 37 55"),
    housing("M40 8 H80 V16 H40 Z"),white("M44 11 L60 10 L76 14 L60 15 Z"),
    water("M42 36 V26 H76 M34 57 H86"),path("cold-line","M45 32 V38 M55 32 V38 M65 32 V38 M75 32 V38 M50 44 V50 M60 44 V50 M70 44 V50")];
  const dx=mark=>[wire("M60 0 V10 M24 12 H36 M60 63 V72"),vents,fins,
    air("M24 36 H96 M86 31 L94 36 L86 41"),water("M36 21 H75 V29 H46 V43 H75 V51 H36 V21"),
    path("dark","M42 46 H78 V64 H42 Z"),shine(mark)];
  const mixer=[metal("M30 0 H90 V64 H30 Z"),white("M31 16 H89 V32 H31 Z M31 40 H89 V56 H31 Z M52 26 H68 V46 H52 Z"),
    air("M24 24 H96 M24 48 H96 M60 24 V48"),path("resistance","M33 18 L47 30 M33 42 L47 54 M53 41 L67 31"),wire("M60 72 V57")];
  const deltaP=(line,duct)=>[line("M60 0 V72"),wire("M24 36 H35"),
    path("probe",disk),
    face("probe-detail","M38 36 A22 22 0 0 1 82 36 M42 35 H38 M78 35 H82 M60 14 V19 M45 20 L48 24 M75 20 L72 24"),
    face("sensor","M56 39 L72 23 L63 42 Z"),ink("M46 53 L52 42 L58 53 Z M64 55 V43 H71 Q78 48 71 50 H64"),
    path("detail",duct?"M67 66 H75 M71 62 V70 M67 5 H75":"M67 6 H75 M71 2 V10 M67 67 H75")];
  const delay=(four)=>[water("M24 36 H96 M60 72 V"+(four?0:36)),
    metal("M33 11 Q60 -11 87 11 V61 Q60 72 33 61 Z"),shine("M38 13 V60"),
    path("pipe-body","M34 31 Q47 23 60 31 T86 31 V60 Q60 70 34 60 Z"),
    shine("M41 43 H77 M69 36 L77 43 L69 50")];
  const chartIcon=d=>[...meter,ink(d)];
  const scheduleIcon=d=>[control,face("table","M34 9 H86 V32 H34 Z"),
    face("detail","M34 17 H86 M34 24 H86 M47 9 V32 M60 9 V32 M73 9 V32"),ink(d)];
  const controller=(text)=>[control,face("axis","M30 57 H90 M30 12 V57"),ink(text)];
  const pi="M43 48 V20 H54 Q68 20 64 30 Q62 36 54 36 H43 M70 20 H84 M77 20 V48 M70 48 H84";
  const temperatureBand="M42 49 H72 V21 H49 V49 M72 21 H85 M53 16 L60 21 L53 26 M66 44 L59 49 L66 54";
  const pulse="M36 49 V20 H56 V49 H74 V20 H84";
  Object.assign(icons,{
    tempRamp:chartIcon("M36 49 H47 L73 19 H85"),runPulse:chartIcon(pulse),
    speedStep:chartIcon("M36 20 H60 V49 H85"),damperRamp:chartIcon("M36 56 L82 13"),
    coolPID:controller(pi),tempBand:chartIcon(temperatureBand),
    realSelect:[control,wire("M24 36 H41 M60 72 V55 H41 M60 0 V25 M96 36 H77 L45 53"),
      path("threshold","M60 26 V43"),path("signal","M38 32 H45 V39 H38 Z M38 51 H45 V58 H38 Z M73 32 H80 V39 H73 Z")],
    humidityX:controller("M43 48 L76 17 M43 18 A6 6 0 1 0 44 18 M75 36 A6 6 0 1 0 76 36"),
    supplySchedule:scheduleIcon("M34 44 H48 V57 H73 V44 H86"),
    waterLoss:resistance(water),airLoss:resistance(air),ahuResistance:resistance(air),
    ductReference:[...resistance(air),shine("M45 16 H75 M48 10 V20 M60 10 V20 M72 10 V20")],
    testProbe:probe(air),liquidProbe:probe(water),testWater:reservoir,returnWater:reservoir,
    waterRef:[water("M80 24 H96 M80 48 H96"),...reservoir],
    inletWater:source(true),eirSource:source(true),inletAir:source(false),testAir:icons.airBoundary,
    coilValveEq:[...shaft,wire("M60 16 V36"),water("M24 36 H96"),
      path("valve","M29 20 L91 52 V20 L29 52 Z"),path("valve-dark","M60 36 L91 52 V20 Z"),
      path("detail","M40 57 V72 H81 M43 68 Q72 68 79 55")],
    ratedWetCoil:wet,eirMcQuay:chiller,fixedSpeedPump:pump(false),speedPump:pump(true),
    testTower:tower,sfWeather:icons.fcuWeather,dxWeather:icons.fcuWeather,
    wetBus:[path("bus","M24 36 L33 0 H87 L96 36 L87 72 H33 Z"),face("pipe-body",drop),
      face("bus-dots","M45 10 H46 M59 10 H60 M73 10 H74")],
    towerVolume:[water("M60 72 V60 M80 36 H96 M24 60 H40"),red("M24 24 H40"),
      metal("M33 6 Q60 -6 87 6 V62 Q60 74 33 62 Z"),path("pipe-body","M34 32 Q47 24 60 32 T86 32 V61 Q60 72 34 61 Z"),
      shine("M39 12 V58 M50 48 Q41 40 54 37 M63 53 Q54 45 67 42 M76 48 Q67 40 80 37")],
    testHeat:[red("M24 36 H38 M44 15 H96 M44 36 H96 M44 57 H96"),
      path("terminal","M34 0 H42 V72 H34 Z M60 7 L46 15 L60 23 Z M60 28 L46 36 L60 44 Z M60 49 L46 57 L60 65 Z")],
    dxOutside:[air("M60 36 V72 M60 12 H96 M60 24 H96 M60 36 H96 M60 48 H96 M60 60 H96"),...icons.airBoundary],
    dxRoom:[air("M24 36 H44 M60 55 V72"),wire("M24 60 H36 M60 0 V11"),
      metal("M34 9 H96 V63 H34 Z"),white("M40 15 H90 V57 H40 Z"),
      path("pipe-body","M44 19 H59 V37 H44 Z"),shine("M51 19 V37 M44 28 H59"),
      red("M47 52 Q40 47 47 42 M56 52 Q49 47 56 42"),path("sensor","M69 44 V22 H73 V44 A5 5 0 1 1 69 44")],
    dxFan:fan("M38 34 H51 M44 27 V41"),
    dxRecovery:[vents,fins,air("M24 24 H96 M85 18 L94 24 L85 30 M96 48 H24 M35 42 L26 48 L35 54"),
      white("M51 16 H69 V56 H51 Z"),red("M60 19 V52 M55 26 L60 19 L65 26 M55 45 L60 52 L65 45")],
    twoStage:chartIcon("M36 51 H51 V35 H67 V18 H84"),dxP:controller("M53 49 V18 H65 A9 9 0 0 1 65 36 H53"),
    dxEnergy:[control,ink("M52 19 Q45 14 44 25 L41 46 Q40 54 34 49 M56 24 L61 48 L67 35 L73 48 L78 24"),
      face("axis","M35 56 H85 M78 52 L85 56 L78 60")],
    dxSingleSpeed:dx("M47 59 H56 V51 H73"),dxMultiStage:dx("M46 60 H55 V55 H64 V50 H74"),
    dxVariableSpeed:dx("M46 60 L74 49 M65 49 H74 V56"),
    curveFan:fan("M36 47 V26 M36 47 H52 M37 42 Q44 42 50 27"),
    eulerFan:fan("M36 47 V26 M36 47 H52 M37 42 Q43 18 51 40"),
    efficiencyFan:fan("M36 47 V26 M36 47 H52 M37 34 H51"),
    airSix:[air("M60 0 V36 M60 12 H96 M60 24 H96 M60 36 H96 M60 48 H96 M60 60 H96"),...icons.airBoundary],
    resetDamper:[...shaft,metal("M24 22 H96 V50 H24 Z"),white("M25 25 H95 V47 H25 Z"),
      air("M24 36 H96"),path("resistance","M60 16 V62 M38 26 L82 46"),metal("M52 61 H68 V72 H52 Z M56 36 A4 4 0 1 0 64 36 A4 4 0 1 0 56 36")],
    ductPressure:deltaP(air,true),waterPressure:deltaP(water,false),
    co2Suite:[control,air("M24 24 H34 V9 H87 M24 48 H34 V63 H87"),
      metal("M39 15 H88 V57 H39 Z"),white("M41 17 H86 V55 H41 Z"),
      path("detail","M55 15 V57 M72 15 V57 M39 36 H88"),
      path("pipe-body","M42 19 H52 V24 H42 Z M59 19 H69 V24 H59 Z M75 19 H85 V24 H75 Z M42 48 H52 V53 H42 Z M59 48 H69 V53 H59 Z M75 48 H85 V53 H75 Z")],
    mixingBox:mixer,outsidePressure:[air("M75 24 H96 M75 48 H96"),...icons.airBoundary],
    supplyDpFan:fan("M35 41 L43 27 L51 41 Z"),returnDpFan:fan("M35 31 L43 45 L51 31 Z"),
    ductP:controller("M37 47 L47 25 L57 47 Z M64 48 V20 H74 A8 8 0 0 1 74 36 H64"),
    onPulse:[...meter,face("boolean",pulse)],rateLimiter:[...meter,face("threshold",pulse),ink("M36 52 L53 22 H62 L78 52 H85")],
    primaryPump:[...pump(false),wire("M48 0 V5 M72 0 V5")],returnDelay3:delay(false),returnDelay4:delay(true),
    injection:[control,water("M24 24 H96 M24 48 H96 M59 24 V48"),wire("M36 0 V16 M60 0 V17 M84 0 V13"),
      path("valve","M28 16 L48 32 V16 L28 32 Z"),path("fan","M65 24 A12 12 0 1 0 89 24 A12 12 0 1 0 65 24 Z"),
      white("M73 16 L85 24 L73 32 Z"),path("cold-line","M49 54 L40 48 L49 42 M82 54 L73 48 L82 42")],
    branchLoad:[...shaft,wire("M60 16 V24 M48 72 V61 M72 72 V61"),vents,water("M24 36 H46 V20 H55 V53 H65 V20 H74 V36 H96"),
      air("M41 58 H78 M72 54 L79 58 L72 62")],
    hydMode:scheduleIcon("M34 57 H46 V43 H74 V57 H86"),hydLoads:scheduleIcon("M34 57 L48 39 L66 56 L86 43 M34 43 L46 57 L72 40 L86 57"),
    modeEnabled:[request,ink("M43 18 L74 36 L43 54")],pumpReset:[...controller(pi),face("boolean","M36 13 H83 V8")],
    modePID:[...controller(pi),face("axis","M36 64 H52 V61 H67 V64 H83")],
    valveMax:[control,face("axis","M34 55 L77 12 M34 20 L84 43"),ink("M34 20 L58 31 L77 12")],
    temperaturePass:[control,ink("M24 36 H96 M63 21 L78 36 L63 51")]
  });
  // Shared 72 × 72 drawing area centered on the routing origin (60, 36).
  const square = "M 24 0 H 96 V 72 H 24 Z";
  const roundedSquare = frame;
  const hysteresis = [
    {d: roundedSquare, className:"icon-control"},
    {d:"M 35 9 V 60 H 87 M 32 14 L 35 9 L 38 14 M 82 57 L 87 60 L 82 63", className:"icon-axis"},
    {d:"M 48 18 V 60 M 74 18 V 60", className:"icon-threshold"},
    {d:"M 35 50 H 74 V 18 H 86 M 74 18 H 48 V 50", className:"icon-feedback"},
    {d:"M 43 32 L 48 41 L 53 32 Z M 69 36 L 74 27 L 79 36 Z", className:"icon-signal"},
    {d:"M 35 50 H 74 M 48 18 H 86", className:"icon-switch"}
  ];
  const booleanToReal = [
    {d: roundedSquare, className:"icon-control"},
    // B → R and the low/high levels are symbols, not hard-coded output values.
    {d:"M 36 35 V 13 H 42 C 51 13 51 24 42 24 H 36 M 42 24 C 52 24 52 35 42 35 H 36",className:"icon-boolean"},
    {d:"M 72 35 V 13 H 78 C 88 13 88 25 78 25 H 72 M 77 25 L 85 35 M 54 24 H 65 M 60 19 L 65 24 L 60 29",className:"icon-feedback"},
    {d:"M 36 58 H 60 V 46 H 84", className:"icon-feedback"},
    {d:"M 36 58 H 60",className:"icon-switch"}
  ];
  for (const chart of [hysteresis,booleanToReal]) for (const item of chart) item.upright=true;
  Object.assign(icons,{
    heatProbe: [
      {d:"M 24 36 H 58",className:"icon-flow"},
      {d:"M 62 36 H 96",className:"icon-control-line"},
      {d:"M 54 51 V 6 A 6 6 0 0 1 66 6 V 51 C 76 58 71 72 60 72 S 44 58 54 51 Z",className:"icon-probe"},
      {d:"M 56 52 V 20 H 64 V 52 A 9 9 0 1 1 56 52 Z",className:"icon-terminal"},
      {d:"M 41 12 H 50 M 45 20 H 50 M 41 28 H 50",className:"icon-probe-detail"},
      {d:"M 72 13 V 29 M 82 13 L 72 22 L 82 29",className:"icon-probe-detail",pivot:"77 21"}
    ],
    subtract: [
      {d:roundedSquare,className:"icon-control"},
      // u1 enters on the left, u2 at the bottom, y exits on the right.
      {d:"M 24 36 H 41 M 60 55 V 72 M 79 36 H 96",className:"icon-control-line"},
      {d:"M 41 36 A 19 19 0 1 0 79 36 A 19 19 0 1 0 41 36 Z",className:"icon-sum-ring"},
      {d:"M 51 36 H 69",className:"icon-minus"}
    ],
    cdlHysteresis: hysteresis, mslHysteresis: hysteresis,
    cdlBooleanToReal: booleanToReal, mslBooleanToReal: booleanToReal,
    fixedTemperature: [
      {d: square, className: "icon-temperature"},
      {d: "M 42 46 V 59 M 42 52 L 51 46 M 42 52 L 51 59", className: "icon-detail"},
      {d: "M 24 36 H 80 M 76 29 L 85 36 L 76 43 M 85 36 H 96", className: "icon-flow"}
    ],
    thermalConductor: [
      {d: square, className: "icon-conductor"},
      {d: "M 24 0 V 72 M 96 0 V 72", className: "icon-detail"}
    ],
    mixingVolume: [
      {d: "M 24 36 C 24 12 39 0 60 0 C 78 0 93 9 96 18 V 54 C 93 63 78 72 60 72 C 39 72 24 60 24 36 Z", className: "icon-dark"},
      {d: "M 30 40.5 C 39 31.5 49.5 49.5 60 40.5 S 81 31.5 90 40.5", className: "icon-light-line"}
    ],
    fixedHeatFlow: [
      {d: "M 24 18 H 72 M 24 54 H 72", className: "icon-flow"},
      {d: "M 64 10 L 78 18 L 64 26 Z M 64 46 L 78 54 L 64 62 Z M 82 0 H 96 V 72 H 82 Z", className: "icon-terminal"}
    ],
    prescribedTemperature: [
      {d: square, className: "icon-temperature"},
      {d: "M 44 24 V 48 M 44 36 L 56 24 M 44 36 L 56 48", className: "icon-detail"}
    ],
    realConstant:icons.constant,
    temperatureSensor: [
      {d: "M 24 36 H 96", className: "icon-pipe"},
      {d: "M 54 0 H 66 V 54 A 10 10 0 1 1 54 54 Z", className: "icon-sensor"},
      {d: "M 44 12 H 51 M 44 20 H 51 M 44 28 H 51", className: "icon-detail"}
    ],
    airFan: [
      {d:"M 24 29 H 96 V 43 H 24 Z",className:"icon-pipe-body"},
      {d:"M 24 36 A 36 36 0 1 0 96 36 A 36 36 0 1 0 24 36 Z",className:"icon-fan"},
      {d:"M 43 17 L 79 36 L 43 55 Z",className:"icon-white"}
    ],
    heatRecovery: [
      housing(square),fins,
      {d:"M 24 24 H 96 M 24 48 H 96",className:"icon-air-line"},
      {d:"M 45 20 L 51 24 L 45 28 M 75 44 L 69 48 L 75 52",className:"icon-light-line"}
    ],
    coolingCoil: [
      {d:square,className:"icon-exchanger"},
      {d:"M 24 24 H 96",className:"icon-cold-line"},
      {d:"M 24 48 H 96",className:"icon-air-line"},
      {d:"M 31 6 V 66 M 42 6 V 66 M 54 6 V 66 M 66 6 V 66 M 78 6 V 66 M 89 6 V 66",className:"icon-light-line"},
      {d:"M 45 20 L 51 24 L 45 28",className:"icon-cold-line"},
      {d:"M 75 44 L 69 48 L 75 52",className:"icon-air-line"},
      path("pipe-body","M48 54 q-9 14 0 15 q9 -1 0 -15Z M72 54 q-9 14 0 15 q9 -1 0 -15Z")
    ],
    outside: [
      {d:"M 96 36 C 96 12 81 0 60 0 C 42 0 27 9 24 18 V 54 C 27 63 42 72 60 72 C 81 72 96 60 96 36 Z",className:"icon-dark"},
      {d:"M 30 36 C 40.5 24 51 48 61.5 36 S 81 24 90 36",className:"icon-light-line"}
    ],
    waterSource: [
      {d:"M 24 36 A 36 36 0 1 0 96 36 A 36 36 0 1 0 24 36 Z",className:"icon-control"},
      {d:"M 43 20 L 77 36 L 43 52 Z",className:"icon-white"}
    ],
    waterSink: [
      {d:"M 24 36 A 36 36 0 1 0 96 36 A 36 36 0 1 0 24 36 Z",className:"icon-dark"},
      {d:"M 48 24 V 48 M 48 30 H 64 Q 70 30 70 36 Q 70 42 64 42 H 48",className:"icon-light-line"}
    ],
    weatherReader:icons.fcuWeather,
    weatherBus: [
      {d:"M 24 36 L 33 0 H 87 L 96 36 L 87 72 H 33 Z",className:"icon-bus"},
      {d:"M 39 23 H 41 M 59 23 H 61 M 79 23 H 81 M 49 49 H 51 M 69 49 H 71",className:"icon-bus-dots"}
    ],
    medium: [
      {d: roundedSquare, className: "icon-medium-background"},
      {d: "M 36 20 A 5 5 0 1 0 46 20 A 5 5 0 1 0 36 20 Z M 56 15 A 5 5 0 1 0 66 15 A 5 5 0 1 0 56 15 Z M 76 25 A 5 5 0 1 0 86 25 A 5 5 0 1 0 76 25 Z M 53 34 A 5 5 0 1 0 63 34 A 5 5 0 1 0 53 34 Z M 34 48 A 5 5 0 1 0 44 48 A 5 5 0 1 0 34 48 Z M 55 54 A 5 5 0 1 0 65 54 A 5 5 0 1 0 55 54 Z M 75 49 A 5 5 0 1 0 85 49 A 5 5 0 1 0 75 49 Z", className: "icon-medium-atom"}
    ],
    waterMedium: [
      {d: roundedSquare, className: "icon-medium-background"},
      {d: "M 55 36 L 75 20 M 55 36 L 75 52", className: "icon-medium-bond"},
      {d: "M 35 36 A 16 16 0 1 0 67 36 A 16 16 0 1 0 35 36 Z", className: "icon-medium-dark-atom"},
      {d: "M 70 17 A 8 8 0 1 0 86 17 A 8 8 0 1 0 70 17 Z M 70 55 A 8 8 0 1 0 86 55 A 8 8 0 1 0 70 55 Z", className: "icon-medium-atom"}
    ]
  });
  // The drawings use the connector order in StudioParts and the 270° grid in WireRouter.
  const stratified = enhanced => [
    water("M24 24 H40 M80 48 H96"),red("M24 48 H38 M60 0 V10"),
    metal("M35 10 C35 -1 85 -1 85 10 V62 Q60 82 35 62 Z"),
    path("terminal","M40 12 Q60 5 80 12 V25 H40 Z"),
    path("bus","M40 25 H80 V44 H40 Z"),
    path("pipe-body","M40 44 H80 V60 Q60 68 40 60 Z"),
    ... (enhanced ? [shine("M40 17 H80 M40 31 H80 M40 38 H80 M40 51 H80 M40 57 H80")] : []),
    shine("M44 13 V59"),path("detail","M35 10 Q60 20 85 10")
  ];
  const instrument=glyph=>[
    path("probe",disk),ink(glyph)];
  const flowBoundary=liquid=>[wire("M60 0 V14"),(liquid?water:air)("M24 36 H41"),
    path("fan",disk),
    white("M40 36 L76 14 V58 Z"),face("feedback","M53 42 V31 M53 34 Q59 27 61 35 V42 M61 34 Q68 27 69 35 V42")];
  const coil=(waterTop,cooling)=>[vents,fins,
    (waterTop?water:air)("M24 24 H96 M86 19 L93 24 L86 29"),
    (waterTop?air:water)("M24 48 H96 M86 43 L93 48 L86 53"),
    cooling ? path("pipe-body","M44 30 l-5 10 h10 Z M60 30 l-5 10 h10 Z M76 30 l-5 10 h10 Z")
      : path("terminal","M44 41 l-5 -10 h10 Z M60 41 l-5 -10 h10 Z M76 41 l-5 -10 h10 Z")];
  const terminalUnit=[control,red("M48 0 V34 L60 46"),water("M72 0 V34 L60 46"),
    air("M60 46 V72"),metal("M36 15 H84 V32 H36 Z"),
    path("probe-detail","M40 28 L55 19 M65 19 L80 28"),wire("M24 36 H36 V24 M84 24 V36 H96"),
    path("signal","M54 55 H66 L60 63 Z")];
  const tee=(line,up=false)=>[metal(disk),shine("M37 17 Q60 -4 83 17"),path("detail",up?"M24 31 H55 V0 M65 0 V31 H96 M24 41 H96":
    "M24 41 H55 V72 M65 72 V41 H96 M24 31 H96"),line(up?"M24 36 H96 M60 0 V36":"M24 36 H96 M60 36 V72"),
    metal(up?"M29 26 H35 V46 H29 Z M85 26 H91 V46 H85 Z M50 5 H70 V11 H50 Z":
      "M29 26 H35 V46 H29 Z M85 26 H91 V46 H85 Z M50 61 H70 V67 H50 Z")];
  const drive=[wire("M60 0 V10"),...motor,path("probe-detail","M33 62 L85 10 H69 M85 10 V26")];
  const fanDrive=[control,face("fan","M34 39 A20 20 0 1 0 74 39 A20 20 0 1 0 34 39 Z"),
    face("white","M46 26 L67 39 L46 52 Z"),ink("M39 58 L83 14 H69 M83 14 V28")];
  const setpoint=(hot,curve)=>[control,axis,face(hot?"flow":"pipe",curve)];
  Object.assign(icons,{
    inverse:[control,ink("M32 25 H88 L79 16 M88 25 L79 34 M88 47 H32 L41 38 M32 47 L41 56")],
    division:[control,ink("M41 36 H79 M57 21 H63 V25 H57 Z M57 47 H63 V51 H57 Z")],
    vaporProperty:[control,axis,ink("M45 48 Q56 40 50 30 T55 14 M65 48 Q76 40 70 30 T75 14")],
    product:[control,ink("M44 20 L76 52 M44 52 L76 20")],
    mixAirVolume:[path("dark",disk),air("M24 18 H40 L60 36 H96 M24 54 H40 L60 36"),red("M60 0 V10")],
    dryAirRatio:controller("M38 20 L48 48 L60 26 L72 48 L82 20"),
    waterFractionProbe:[path("probe",disk),air("M24 36 H96"),face("pipe-body",drop)],
    wetTemperature:[control,face("pipe-body",drop),ink("M72 18 H86 M79 18 V37")],
    airDensity:[control,ink("M43 60 V31 C43 8 78 8 78 31 C78 55 43 54 43 31")],
    airFractions:icons.humidityX,airFlowTX:[path("fan",disk),white("M83 36 L51 15 V57 Z"),face("pipe-body","M42 20 Q27 42 42 44 Q57 42 42 20 Z")],
    moistVolume:[path("dark",disk),air("M24 36 H96"),wire("M60 0 V14"),red("M60 57 V72"),
      face("pipe-body",drop),shine("M49 43 Q49 51 56 54")],
    airHeaterU:[vents,fins,air("M24 36 H96"),wire("M60 0 V12"),red("M42 19 H78 L42 29 H78 M42 44 H78 L42 54 H78")],
    heatMeter:[path("probe",disk),red("M24 36 H38 M82 36 H96"),ink("M60 20 A16 16 0 1 0 60 52 A16 16 0 1 0 60 20 M63 41 L78 56")],
    steamProperty:[control,axis,face("flow","M40 54 Q47 31 56 23 Q66 13 75 28 L84 54"),face("pipe","M40 44 H81")],
    waterProperty:[control,axis,face("pipe-body",drop)],
    moistAirSupply:[path("fan",disk),white("M38 36 L69 15 V57 Z"),face("pipe-body","M76 20 Q61 42 76 44 Q91 42 76 20 Z")],
    supplyAirHeater:[vents,fins,air("M24 36 H96 M86 30 L94 36 L86 42"),wire("M60 0 V12"),red("M42 19 H78 L42 29 H78 M42 44 H78 L42 54 H78")],
    plateNTU:[housing("M32 0 H88 V72 H32 Z"),...Array.from({length:6},(_,i)=>metal("M"+(37+i*8)+" 10 h4 v52 h-4 Z")),
      red("M24 24 H96 M84 17 L91 24 L84 31"),water("M96 48 H24 M36 41 L29 48 L36 55")],
    flowWetCoil:[vents,fins,water("M24 24 H96 M84 19 L91 24 L84 29"),
      air("M96 48 H24 M36 43 L29 48 L36 53"),
      ...[46,60,74].map(x=>path("pipe-body",`M${x} 29 q-9 14 0 15 q9 -1 0 -15Z`))],
    plateValve:icons.coilValveEq,hotPID:icons.coolPID,
    tankLayers:stratified(false),tankEnhanced:stratified(true),
    tankSupply:[...reservoir,wire("M96 36 H86"),water("M24 24 H30 M24 48 H30")],
    tankReturn:[...reservoir,wire("M96 36 H86"),water("M24 24 H30 M24 48 H30")],
    variableAirSink:flowBoundary(false),variableWaterSink:flowBoundary(true),
    enthalpyMeter:instrument("M50 24 V48 M70 24 V48 M50 36 H70 M59 19 H62"),
    humidityProbe:[path("probe",disk),
      face("pipe-body","M60 16 C57 23 46 34 46 41 A14 14 0 0 0 74 41 C74 34 63 23 60 16 Z"),
      face("highlight","M53 47 L67 32 M53 33 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0 M64 45 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0")],
    integralSignal:[control,ink("M76 14 Q63 7 61 22 L57 50 Q55 65 43 58")],
    weightedSum:[path("control",disk),
      ink("M49 28 H63 M56 21 V35 M55 45 H69")],
    tempPulse:chartIcon("M35 49 H43 V21 H62 V49 H80 V21 H86"),heatStep:chartIcon("M35 20 H58 V49 H86"),
    ambientWave:chartIcon("M35 36 Q47 4 60 36 T85 36"),
    tankTemp:chartIcon("M35 18 H60 V49 H86"),tankPressure:chartIcon("M35 51 H51 V38 H66 V24 H80 V38 H86"),
    coilFlowWater:chartIcon("M35 19 H46 L63 52 H86"),coilFlowAir:chartIcon("M35 19 H55 L66 51 L76 36 H86"),
    flowOpening:[air("M24 36 H96"),metal("M48 0 H72 V20 L62 29 H58 L48 20 Z M48 72 H72 V52 L62 43 H58 L48 52 Z"),
      shine("M52 4 V18 L58 23 M52 68 V54 L58 49")],
    airColumn:[metal("M24 22 H96 V50 H24 Z"),shine("M24 26 H96"),air("M24 36 H96"),
      path("detail","M28 9 H92 M28 0 V18 M92 0 V18 M28 63 H92 M28 54 V72 M92 54 V72"),path("feedback","M36 31 L27 36 L36 41 M84 31 L93 36 L84 41")],
    airSpace:[path("dark",disk),air("M60 0 V11 M60 61 V72"),red("M24 36 H36"),
      shine("M37 26 H70 Q80 26 76 18 Q72 13 68 19 M35 36 H81 Q89 36 86 30 M38 46 H69 Q80 46 75 54 Q71 59 66 53")],
    dd_weaDat:icons.fcuWeather,dd_weaBus:icons.solarBus,dd_flo:floor,
    dd_amb:[path("dark",disk),shine("M34 31 H79 M41 41 H84 M49 51 H74")],
    dd_fil:[...resistance(air),shine("M40 8 H80 M40 64 H80")],
    dd_preHeaCoi:coil(false,false),dd_heaCoi:coil(true,false),dd_cooCoi:coil(true,true),
    dd_fanSupCol:drive,dd_fanSupHot:drive,dd_fanRet:[wire("M60 72 V62"),...drive.slice(1)],dd_pumPreHea:[wire("M60 0 V8"),...motor,face("white","M62 15 H69 V21 H62 Z")],
    dd_sinHea:reservoir,dd_sinCoo:reservoir,dd_souHea:reservoir,dd_souCoo:reservoir,
    dd_valCoo:icons.coilValve,dd_valHea:icons.coilValve,dd_valPreHea:icons.coilValveEq,
    dd_TPreHeaCoi:probe(air),dd_TRet:probe(air),dd_TMix:probe(air),dd_TCoiCoo:probe(air),dd_TCoiHea:probe(air),
    dd_VOut1:instrument("M48 24 L60 49 L72 24 M58 19 H62"),
    dd_cor:terminalUnit,dd_sou:terminalUnit,dd_eas:terminalUnit,dd_nor:terminalUnit,dd_wes:terminalUnit,
    dd_splCol1:tee(water),dd_splCol2:tee(water,true),dd_splHotColDec:tee(air),
    dd_conFanSupHot:fanDrive,dd_conFanSupCol:fanDrive,dd_conFanRet:fanDrive,
    dd_conTMix:icons.coolPID,dd_conCooCoi:icons.coolPID,dd_heaCoiCon:icons.coolPID,
    dd_conPreHeatCoi:[control,axis,red("M36 17 H48 L72 51 H86"),ink("M36 39 H55 V51 H86")],
    dd_TSupSetHea:setpoint(true,"M35 19 H48 L75 49 H86"),dd_TSetCoo:setpoint(false,"M35 49 H48 L75 19 H86"),
    dd_TSetHot:setpoint(true,"M35 21 H56 V34 H72 V46 H86"),dd_TMixSet:[control,axis,red("M35 19 L54 36 H85"),water("M35 36 H66 L85 50")],
    dd_TSetRoo:[control,axis,red("M35 50 H48 V39 H74 V50 H85"),water("M35 16 H48 V27 H74 V16 H85")],
    dd_occSch:scheduleIcon("M35 56 H46 V41 H76 V56 H86"),
    dd_modeSelector:[control,face("bus","M33 30 H47 V42 H33 Z M73 10 H87 V22 H73 Z M73 50 H87 V62 H73 Z"),
      ink("M47 36 L73 16 M66 16 H73 V23 M73 56 H51 V47 M45 52 L51 46 L57 52")],
    dd_controlBus:[path("bus","M24 12 L36 0 H84 L96 12 L86 62 L74 72 H46 L34 62 Z"),path("bus-dots","M42 29 h3 M59 29 h3 M76 29 h3 M51 42 h3 M68 42 h3")],
    dd_TRooAir:[control,path("signal","M30 34 H90 V43 H30 Z"),wire("M24 36 H30 M36 43 V72 M48 43 V72 M60 43 V72 M72 43 V72 M84 43 V72")],
    dd_TOut:[control,wire("M24 36 H96"),path("signal","M73 29 L86 36 L73 43 Z")],
    dd_min:[control,ink("M34 46 V29 L42 39 L50 29 V46 M57 29 V46 M65 46 V29 L83 46 V29")],
    dd_ave:[control,ink("M34 46 L40 28 L46 46 M36 40 H44 M49 28 L56 46 L63 28 M86 28 H70 V46 H86 M70 37 H83")],
    dd_conEco:chartIcon("M35 49 H48 L60 19 H72 L84 49"),
    dd_eco:[metal(frame),air("M24 36 H96 M60 72 V36 L84 12 V0"),wire("M60 0 V19"),
      path("probe-detail","M33 25 L46 47 M48 56 L73 62 M65 13 L85 29")],
    dd_gaiPumPreCoi:icons.gain,dd_pStaPre_Set:chartIcon("M35 36 H86"),dd_pStaBui_Set:chartIcon("M35 36 H86")
  });
  for(const zone of ["Roo1","Sou","Eas","Nor"]) {
    icons["dd_splRet"+zone]=tee(air);
    icons["dd_splSup"+zone+"Hot"]=tee(air);
    icons["dd_splSup"+zone+"Col"]=tee(air);
  }
  return icons;
})();
