// Web adapter derived from Buildings 14.0.0 Examples.VAVCO2.BaseClasses.Suite and Fluid.FixedResistances.Junction.
// License
//
// Modelica Buildings Library. Copyright (c) 1998-2026
// Modelica Association,
// International Building Performance Simulation Association (IBPSA),
// The Regents of the University of California, through Lawrence Berkeley National Laboratory
// (subject to receipt of any required approvals from the U.S. Dept. of Energy) and
// contributors.
// All rights reserved.
//
//
// NOTICE.  This Software was developed under funding from the U.S. Department of Energy and
// the U.S. Government consequently retains certain rights.
// As such, the U.S. Government has been granted for itself and others acting on its behalf
// a paid-up, nonexclusive, irrevocable, worldwide license in the Software
// to reproduce, distribute copies to the public, prepare derivative works, and
// perform publicly and display publicly, and to permit other to do so.
//
//
// Redistribution and use in source and binary forms, with or without modification,
// are permitted provided that the following conditions are met:
//
//
//
// Redistributions of source code must retain the above copyright notice,
// this list of conditions and the following disclaimer.
//
//
// Redistributions in binary form must reproduce the above copyright notice,
// this list of conditions and the following disclaimer
// in the documentation and/or other materials provided with the distribution.
//
//
// Neither the names of the Modelica Association,
// International Building Performance Simulation Association (IBPSA),
// the University of California,
// Lawrence Berkeley National Laboratory,
// U.S. Dept. of Energy,
// nor the names of its contributors
// may be used to endorse or promote products derived from this software
// without specific prior written permission.
//
//
//
// THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
// ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO,
// THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED.
// IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS
// BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
// (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
// LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION)
// HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT,
// STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING
// IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
//
//
// You are under no obligation whatsoever to provide any bug fixes, patches,
// or upgrades to the features, functionality or performance of the source code
// ("Enhancements") to anyone; however, if you choose to make your Enhancements
// available either publicly, or directly to Lawrence Berkeley National
// Laboratory, without imposing a separate written license agreement for such
// Enhancements, then you hereby grant the following license: a non-exclusive,
// royalty-free perpetual license to install, use, modify, prepare derivative
// works, incorporate into other computer software, distribute, and sublicense
// such enhancements or derivative works thereof, in binary and source code form.
//
//
// Note: The license is a revised 3 clause BSD license with an ADDED paragraph
// at the end that makes it easy to accept improvements.

model StudioVAVSuite
  // Buildings 14.0.0 defaults n=2 and deltaM=0.3. Each path keeps its
  // original forward equation, with no approximate inverse annotation.
  function loss
    input Real m;
    input Real k;
    input Real mt;
    output Real dp;
  algorithm
    dp := Buildings.Fluid.BaseClasses.FlowModels.basicFlowFunction_m_flow(m,k,mt);
    annotation(Inline=false,smoothOrder=2);
  end loss;

  function flowRate
    input Real dp;
    input Real k;
    input Real mt;
    output Real m;
  algorithm
    m := Buildings.Fluid.BaseClasses.FlowModels.basicFlowFunction_dp(dp,k,mt);
    annotation(Inline=false,smoothOrder=2);
  end flowRate;

  model Duct
    extends Buildings.Fluid.BaseClasses.PartialResistance(
      final m_flow_turbulent=if dp_nominal_pos>Modelica.Constants.eps then 0.3*m_flow_nominal_pos else 0);
    final parameter Real k=if dp_nominal_pos>Modelica.Constants.eps then m_flow_nominal_pos/sqrt(dp_nominal_pos) else 0;
  equation
    if dp_nominal_pos<=Modelica.Constants.eps then
      dp=0;
    elseif from_dp then
      m_flow=homotopy(actual=flowRate(dp,k,m_flow_turbulent), simplified=m_flow_nominal_pos*dp/dp_nominal_pos);
    else
      dp=homotopy(actual=loss(m_flow,k,m_flow_turbulent), simplified=dp_nominal_pos*m_flow/m_flow_nominal_pos);
    end if;
  end Duct;

  model Branch
    parameter Modelica.Units.SI.MassFlowRate m_flow_nominal[3];
    parameter Modelica.Units.SI.Pressure dp_nominal[3];
    extends Buildings.Fluid.BaseClasses.PartialThreeWayResistance(
      m_flow_small=mDyn_flow_nominal*1e-4,
      mDyn_flow_nominal=sum(abs(m_flow_nominal[:])/3),
      redeclare Duct res1(from_dp=from_dp,m_flow_nominal=m_flow_nominal[1],dp_nominal=dp_nominal[1]),
      redeclare Duct res2(from_dp=from_dp,m_flow_nominal=m_flow_nominal[2],dp_nominal=dp_nominal[2]),
      redeclare Duct res3(from_dp=from_dp,m_flow_nominal=m_flow_nominal[3],dp_nominal=dp_nominal[3]));
  end Branch;

  replaceable package Medium =
      Modelica.Media.Interfaces.PartialMedium "Medium in the component";
  Modelica.Blocks.Interfaces.RealInput p "Pressure";
  Modelica.Fluid.Interfaces.FluidPort_b port_aSup(
    redeclare package Medium = Medium);

  parameter Real scaM_flow "Scaling factor for mass flow rate";
  parameter Modelica.Units.SI.MassFlowRate m0Tot_flow=scaM_flow*(5.196 + 2.8428
       + 1.0044 + 0.9612 + 0.3624 + 0.1584);
  parameter Real l(min=1e-10, max=1) = 0.0001
    "Damper leakage, ratio of flow coefficients k(y=0)/k(y=1)";
  Branch spl34(
    redeclare package Medium = Medium,
    m_flow_nominal=scaM_flow*{1,-1,-1},
    dp_nominal={0.176,-0.844,-0.0662},
    energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState);
  Branch mix55(
    redeclare package Medium = Medium,
    m_flow_nominal=scaM_flow*{-1,1,1},
    dp_nominal=1E3*{-0.263200E-02,0.999990E-03,0.649000E-03},
    energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState);
  Duct res13(
    m_flow_nominal=scaM_flow*1,
    dp_nominal=0.1E3,
    redeclare package Medium = Medium);
  Duct res14(
    m_flow_nominal=scaM_flow*1,
    dp_nominal=0.1E3,
    redeclare package Medium = Medium);
  Duct res15(
    m_flow_nominal=scaM_flow*1,
    dp_nominal=0.1E3,
    redeclare package Medium = Medium);
  Duct res16(
    m_flow_nominal=scaM_flow*1,
    dp_nominal=0.1E3,
    redeclare package Medium = Medium);
  Duct res17(
    m_flow_nominal=scaM_flow*1,
    dp_nominal=0.1E3,
    redeclare package Medium = Medium);
  Branch spl35(
    redeclare package Medium = Medium,
    m_flow_nominal=scaM_flow*{1,-1,-1},
    dp_nominal=1E3*{0.371000E-04,-0.259000E-02,-0.131000E-02},
    energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState);
  Branch spl36(
    redeclare package Medium = Medium,
    m_flow_nominal=scaM_flow*{1,-1,-1},
    dp_nominal=1E3*{0.211000E-03,-0.128000E-01,-0.223000E-02},
    energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState);
  Branch spl37(
    redeclare package Medium = Medium,
    m_flow_nominal=scaM_flow*{1,-1,-1},
    dp_nominal=1E3*{0.730000E-03,-0.128000E-01,-0.938000E-02},
    energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState);
  Branch spl38(
    redeclare package Medium = Medium,
    m_flow_nominal=scaM_flow*{1,-1,-1},
    dp_nominal=1E3*{0.731000E-02,-0.895000E-01,-0.942000E-01},
    energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState);
  Branch mix54(
    redeclare package Medium = Medium,
    m_flow_nominal=scaM_flow*{-1,1,1},
    dp_nominal=1E3*{-0.653000E-02,0.271000E-03,0.402000E-04},
    energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState);
  Branch mix53(
    redeclare package Medium = Medium,
    m_flow_nominal=scaM_flow*{-1,1,1},
    dp_nominal=1E3*{-0.566000E-01,0.541000E-02,0.749000E-04},
    energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState);
  Branch mix52(
    redeclare package Medium = Medium,
    m_flow_nominal=scaM_flow*{-1,1,1},
    dp_nominal=1E3*{-0.353960,0.494000E-03,0.922000E-03},
    energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState);
  Branch mix51(
    redeclare package Medium = Medium,
    m_flow_nominal=scaM_flow*{-1,1,1},
    dp_nominal=1E3*{-0.847600E-01,1.89750,0.150000E-02},
    energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState);
  Modelica.Fluid.Interfaces.FluidPort_b port_bExh(
    redeclare package Medium = Medium);
  Duct res1(
    m_flow_nominal=scaM_flow*1,
    dp_nominal=0.1E3,
    redeclare package Medium = Medium);
  Buildings.Examples.VAVCO2.BaseClasses.RoomVAV roo45(
    redeclare package Medium = Medium,
    ADam=scaM_flow*0.49,
    m_flow_nominal=scaM_flow*5.196,
    VRoo=1820,
    VPle=396,
    final l=l) "Room model";
  Buildings.Examples.VAVCO2.BaseClasses.RoomVAV roo46(
    redeclare package Medium = Medium,
    ADam=scaM_flow*0.245,
    m_flow_nominal=scaM_flow*2.8428,
    VRoo=1210,
    VPle=330,
    final l=l) "Room model";
  Buildings.Examples.VAVCO2.BaseClasses.RoomVAV roo47(
    redeclare package Medium = Medium,
    ADam=scaM_flow*0.128,
    m_flow_nominal=scaM_flow*1.0044,
    VRoo=647,
    VPle=125,
    final l=l) "Room model";
  Buildings.Examples.VAVCO2.BaseClasses.RoomVAV roo48(
    redeclare package Medium = Medium,
    ADam=scaM_flow*0.128,
    m_flow_nominal=scaM_flow*0.9612,
    VRoo=385,
    VPle=107,
    final l=l) "Room model";
  Buildings.Examples.VAVCO2.BaseClasses.RoomVAV roo49(
    redeclare package Medium = Medium,
    ADam=scaM_flow*0.0494,
    m_flow_nominal=scaM_flow*0.3624,
    VRoo=48,
    VPle=13,
    final l=l) "Room model";
  Buildings.Examples.VAVCO2.BaseClasses.RoomVAV roo50(
    redeclare package Medium = Medium,
    ADam=scaM_flow*0.024,
    m_flow_nominal=scaM_flow*0.1584,
    VRoo=155,
    VPle=43,
    final l=l) "Room model";
  Buildings.Examples.VAVCO2.BaseClasses.Occupancy occ "Occupancy";
  Buildings.Fluid.Sensors.RelativePressure dpMea(
      redeclare package Medium = Medium) "Static pressure measurement";
  Modelica.Blocks.Interfaces.RealOutput p_rel "Relative pressure signal";
  Modelica.Blocks.Interfaces.RealOutput yDam[6] "VAV damper positions";
  Buildings.Fluid.Sensors.Pressure pRoo(redeclare package Medium = Medium)
    "Room pressure";
  Modelica.Blocks.Math.Feedback feeBac;
  Modelica.Blocks.Interfaces.RealOutput dPRoo "Room pressurization";
equation
  connect(spl38.port_2, roo50.portSup);
  connect(port_aSup, spl34.port_1);
  connect(spl34.port_2, spl35.port_1);
  connect(spl35.port_2, spl36.port_1);
  connect(spl36.port_2, spl37.port_1);
  connect(spl37.port_2, spl38.port_1);
  connect(dpMea.port_a, spl38.port_1);
  connect(pRoo.p, feeBac.u2);
  connect(roo50.portRoo2, pRoo.port);
  connect(spl34.port_3, roo45.portSup);
  connect(spl35.port_3, roo46.portSup);
  connect(spl36.port_3, roo47.portSup);
  connect(spl37.port_3, roo48.portSup);
  connect(spl38.port_3, roo49.portSup);
  connect(dpMea.port_b, res16.port_b);
  connect(p, feeBac.u1);
  connect(dPRoo, feeBac.y);
  connect(dpMea.p_rel, p_rel);
  connect(roo45.yDam, yDam[1]);
  connect(roo46.yDam, yDam[2]);
  connect(roo47.yDam, yDam[3]);
  connect(roo48.yDam, yDam[4]);
  connect(roo49.yDam, yDam[5]);
  connect(roo50.yDam, yDam[6]);
  connect(occ.y1[1], roo45.nPeo);
  connect(occ.y1[2], roo46.nPeo);
  connect(occ.y2[1], roo47.nPeo);
  connect(occ.y2[2], roo48.nPeo);
  connect(occ.y3[1], roo49.nPeo);
  connect(occ.y3[2], roo50.nPeo);
  connect(port_bExh, mix55.port_1);
  connect(mix55.port_2, mix54.port_1);
  connect(mix54.port_2, mix53.port_1);
  connect(mix53.port_2, mix52.port_1);
  connect(mix52.port_2, mix51.port_1);
  connect(mix51.port_2, roo50.portRet);
  connect(roo48.portRet, mix51.port_3);
  connect(mix52.port_3, roo49.portRet);
  connect(roo47.portRet, mix53.port_3);
  connect(roo46.portRet, mix54.port_3);
  connect(roo45.portRet, mix55.port_3);
  connect(res1.port_b, roo45.portRoo1);
  connect(roo45.portRoo2, res13.port_a);
  connect(res13.port_b, roo46.portRoo1);
  connect(roo46.portRoo2, res14.port_a);
  connect(res14.port_b, roo47.portRoo1);
  connect(roo47.portRoo2, res15.port_a);
  connect(res15.port_b, roo48.portRoo1);
  connect(roo48.portRoo2, res16.port_a);
  connect(res16.port_b, roo49.portRoo1);
  connect(roo49.portRoo2, res17.port_a);
  connect(res17.port_b, roo50.portRoo1);
  connect(roo50.portRoo2, res1.port_a);
end StudioVAVSuite;
