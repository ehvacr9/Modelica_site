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
    gain: [path("control","M24 0 L96 36 L24 72 Z"),path("feedback","M42 23 V49 M55 30 L42 40 L55 49")],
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
  const valve = [path("water-line","M24 36 H96 M60 36 V72"),metal("M27 17 L93 55 V17 L27 55 Z M46 63 H74 V72 H46 Z"),wire("M60 0 V12")];
  const meter = [control,axis];
  const power = [control,face("fan","M62 10 H77 L63 31 H77 L45 64 L55 41 H42 Z")];
  Object.assign(icons,{
    plantFan:motor,pressurePump:icons.waterPump,condenserPump:icons.waterPump,
    serverRoom:[control,metal("M36 9 H84 V63 H36 Z"),ink("M36 27 H84 M36 45 H84 M43 18 H51 M43 36 H51 M43 54 H51")],
    expansionVessel:[pipe,metal("M36 24 A24 24 0 0 1 84 24 V48 A24 24 0 0 1 36 48 Z"),path("fan","M37 36 H83 V48 A23 21 0 0 1 37 48 Z")],
    dryCoil:[...exchanger,path("white","M40 16 L46 56 L53 16 L60 56 L67 16 L74 56 L80 16")],
    economizer:[...exchanger,ink("M37 29 H80 L73 22 M83 43 H40 L47 50")],
    electricEIR:[...exchanger,face("white","M44 35 A16 16 0 1 0 76 35 A16 16 0 1 0 44 35 Z"),ink("M60 22 V48 M49 28 L71 42 M49 42 L71 28")],
    linearValve:valve,equalValve:[...valve,wire("M44 11 Q70 11 77 1")],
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
    coilValve:valve,airMixer:icons.junction,
    airSink:[path("metal",disk),ink("M39 36 H81 M52 24 L40 36 L52 48")],
    outdoorFlow:[path("control",disk),path("fan","M40 12 L86 36 L40 60 Z"),wire("M24 36 H40")],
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
    fcuWater1:[path("fan",disk),face("white","M60 13 Q34 43 50 54 Q60 62 70 54 Q86 43 60 13 Z")],
    fcuWater3:[path("fan",disk),face("white","M42 16 H50 V56 H42 Z M56 16 H64 V56 H56 Z M70 16 H78 V56 H70 Z")]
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
    ahuResistance:[control,path("fan","M24 28 H96 V44 H24 Z"),path("metal","M38 20 L60 30 L82 20 V52 L60 42 L38 52 Z")],
    ahuAir2:icons.airBoundary,ahuAir3:icons.airBoundary,ahuWater:icons.fcuWater1
  });
  const coolingCoil = [...icons.dryCoil,path("water-line","M40 61 H80 M48 64 V70 M60 64 V70 M72 64 V70")];
  Object.assign(icons,{
    tempRamp:[...meter,ink("M37 51 H48 L72 18 H83")],
    runPulse:[...meter,ink("M37 50 V20 H56 V50 H74 V20 H84")],
    speedStep:[...meter,ink("M37 20 H59 V50 H84")],
    coolPID:icons.pid, tempBand:[...meter,ink("M42 49 H72 V21 H49 V49 M72 21 H85")], realSelect:icons.integerSwitch,
    waterLoss:icons.ahuResistance,airLoss:icons.ahuResistance,testProbe:icons.waterProbe,
    testWater:icons.fcuWater1,inletWater:icons.fcuWater1,returnWater:icons.fcuWater1,eirSource:icons.fcuWater1,
    inletAir:icons.airBoundary,testAir:icons.airBoundary,humidityX:[control,ink("M42 51 L78 20 M44 17 A7 7 0 1 0 45 17 M75 41 A7 7 0 1 0 76 41")],
    coilValveEq:valve,supplySchedule:icons.schedule,ratedWetCoil:coolingCoil,eirMcQuay:icons.electricEIR,
    fixedSpeedPump:icons.waterPump,speedPump:[...icons.waterPump,ink("M36 60 L84 12 M71 12 H84 V25")],
    testTower:icons.yorkTower,sfWeather:icons.fcuWeather,wetBus:icons.solarBus,
    towerVolume:[control,path("fan","M30 28 Q45 18 60 28 T90 28 V65 H30 Z")],testHeat:icons.heatInput,
    dxWeather:icons.fcuWeather,dxOutside:icons.airBoundary,dxRoom:room,dxFan:motor,dxRecovery:exchanger,
    twoStage:icons.discreteTrim,dxP:icons.pid,dxEnergy:icons.energyIntegral,
    dxSingleSpeed:icons.dryCoil,dxMultiStage:[...icons.dryCoil,ink("M36 63 H55 V54 H80")],
    dxVariableSpeed:[...icons.dryCoil,ink("M36 66 L84 9 M71 9 H84 V22")]
  });
  const deltaP=[control,ink("M31 48 L43 21 L55 48 Z M64 51 V20 H77 Q92 30 77 38 H64")];
  const manifold=[control,path("water-line","M24 36 H96 M42 36 V12 M60 36 V60 M78 36 V12")];
  Object.assign(icons,{
    curveFan:motor,eulerFan:[...motor,ink("M30 60 Q55 60 85 13")],efficiencyFan:[...motor,ink("M32 57 H88")],
    ductReference:icons.ahuResistance,airSix:icons.airBoundary,resetDamper:icons.damper,damperRamp:icons.tempRamp,ductPressure:deltaP,waterPressure:deltaP,
    co2Suite:[...floor,face("fan","M50 26 H70 V46 H50 Z")],
    mixingBox:[control,ink("M24 22 H96 M24 50 H96 M37 12 L54 32 M65 40 L82 60 M60 22 V50 M52 43 L68 29")],
    outsidePressure:icons.airBoundary,supplyDpFan:motor,returnDpFan:motor,ductP:icons.pid,onPulse:icons.runPulse,rateLimiter:icons.tempRamp,
    waterRef:icons.ahuWater,primaryPump:icons.waterPump,liquidProbe:icons.waterProbe,returnDelay3:manifold,returnDelay4:manifold,
    injection:[...manifold,metal("M33 24 L57 48 V24 L33 48 Z"),path("fan","M63 23 L87 36 L63 49 Z")],
    branchLoad:icons.dryCoil,hydMode:icons.schedule,hydLoads:icons.fcuLoad,modeEnabled:icons.greater,pumpReset:icons.pid,
    modePID:icons.pid,valveMax:[control,ink("M35 50 L58 20 L85 43 M35 24 L58 48 L85 15")],
    temperaturePass:[control,ink("M24 36 H96 M63 21 L78 36 L63 51")]
  });

  return icons;
})();
