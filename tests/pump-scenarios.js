"use strict";

// Small water loop for pump regression tests. In the reversing cases the
// command changes sign at 120 s. The outlet reservoir then becomes the inlet.
function pumpScenario({mediumClass, startTemperature, startPressure, reverse = true}) {
  const wire = (id,port,target,pin) => ({from:{id,port},to:{id:target,port:pin}});
  return {
    components:[
      {id:"MediumW",type:"waterMedium",mediumClass},
      {id:"leftTank",type:"waterSink",boundaryT:288.15},
      {id:"rightTank",type:"waterSink",boundaryT:308.15},
      {id:"pump",type:"waterPump",m_flow_nominal:0.1,startTemperature,startPressure,allowFlowReversal:reverse},
      {id:"request",type:"schedule",timeScale:1,time1:0,load1:0.05,time2:120,load2:reverse ? -0.05 : 0.05,time3:240,load3:0.05}
    ],
    wires:[wire("leftTank","p","pump","pin0"),wire("pump","pin1","rightTank","p"),
      wire("request","pin0","pump","pin2")],
    stopTime:230
  };
}
const pumpScenarios = {
  defaultWater:{},
  density:{mediumClass:"Buildings.Media.Specialized.Water.TemperatureDependentDensity"},
  cold:{startTemperature:283.15},
  hot:{startTemperature:313.15},
  forward:{reverse:false}
};
