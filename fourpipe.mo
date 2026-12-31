// Web simulation adapter derived from Buildings 14.0.0 Fluid.ZoneEquipment.FourPipe.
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

model StudioFourPipe "System model for a four-pipe fan coil unit"
  // Preserve the default Buildings 14 PressureDrop equation (from_dp=false,
  // n=2, deltaM=0.3). The inverse annotation uses a different polynomial
  // near zero. Keep this call opaque to symbolic inversion in web OMC.
  function pressureLoss
    input Modelica.Units.SI.MassFlowRate flowRate;
    input Real coefficient;
    input Modelica.Units.SI.MassFlowRate transition;
    output Modelica.Units.SI.PressureDifference loss;
  algorithm
    loss := Buildings.Fluid.BaseClasses.FlowModels.basicFlowFunction_m_flow(
      flowRate, coefficient, transition);
    annotation(Inline=false, smoothOrder=2);
  end pressureLoss;

  // The valve sees prescribed water pressures. Invert the same monotone
  // pressure curve numerically to avoid an ill-conditioned residual when
  // the valve is almost closed. Newton starts at x=1 on the convex branch.
  function valveFlow
    input Modelica.Units.SI.PressureDifference pressure;
    input Real coefficient;
    input Modelica.Units.SI.MassFlowRate transition;
    output Modelica.Units.SI.MassFlowRate rate;
  protected
    Real y;
    Real x;
  algorithm
    if transition <= 0 or abs(pressure) >= (transition/coefficient)^2 then
      rate := sign(pressure)*coefficient*sqrt(abs(pressure));
    else
      y := abs(pressure)/(transition/coefficient)^2;
      x := 1;
      for i in 1:10 loop
        x := x - (x*(0.375 + (0.75 - 0.125*x*x)*x*x) - y)/
                 (0.375 + (2.25 - 0.625*x*x)*x*x);
      end for;
      rate := sign(pressure)*transition*x;
    end if;
    annotation(Inline=false, smoothOrder=2);
  end valveFlow;

  // TwoWayLinear at its standard FourPipe settings. Keep the original
  // actuator dynamics, leakage characteristic and series resistance.
  model WaterValve
    extends Buildings.Fluid.Actuators.BaseClasses.PartialTwoWayValve(
      phi=max(0.1*l, l + y_actual*(1 - l)));
  initial equation
    assert(l > 0, "Valve leakage parameter l must be bigger than zero.");
  equation
    kVal = phi*Kv_SI;
    k = if dpFixed_nominal > Modelica.Constants.eps then
          sqrt(1/(1/kFixed^2 + 1/kVal^2)) else kVal;
    m_flow = homotopy(actual=valveFlow(dp, k, m_flow_turbulent),
                      simplified=m_flow_nominal_pos*dp/dp_nominal_pos);
  end WaterValve;

  model AirPath
    extends Buildings.Fluid.BaseClasses.PartialResistance(
      final m_flow_turbulent=if dp_nominal_pos > Modelica.Constants.eps then 0.3*m_flow_nominal_pos else 0);
  equation
    if dp_nominal_pos > Modelica.Constants.eps then
      dp = homotopy(actual=pressureLoss(m_flow, m_flow_nominal_pos/sqrt(dp_nominal_pos), m_flow_turbulent),
                    simplified=dp_nominal_pos*m_flow/m_flow_nominal_pos);
    else
      dp = 0;
    end if;
  end AirPath;

  replaceable package MediumA = Modelica.Media.Interfaces.PartialMedium
    "Medium for air";

  replaceable package MediumHW = Modelica.Media.Interfaces.PartialMedium
    "Medium for hot water";

  replaceable package MediumCHW = Modelica.Media.Interfaces.PartialMedium
    "Medium for chilled water";

  parameter Buildings.Controls.OBC.ASHRAE.G36.Types.HeatingCoil
    heaCoiTyp=Buildings.Controls.OBC.ASHRAE.G36.Types.HeatingCoil.WaterBased
    "Heating coil type";

  parameter Modelica.Units.SI.HeatFlowRate QHeaCoi_flow_nominal(final min=0,
      final start=0) "Nominal heat flow rate of heating coil";

  parameter Modelica.Units.SI.Temperature THeaCoiWatSup_nominal=333.15
    "Design water temperature entering heating coil";
  parameter Modelica.Units.SI.Temperature THeaCoiAirEnt_nominal=293.15
    "Design air temperature entering heating coil";

  parameter Modelica.Units.SI.HeatFlowRate QCooCoi_flow_nominal(final max=0,
      final start=0) "Nominal heat flow rate of cooling coil";

  parameter Modelica.Units.SI.Temperature TCooCoiWatEnt_nominal=279.83
    "Design water inlet temperature of cooling coil";
  parameter Modelica.Units.SI.Temperature TCooCoiAirEnt_nominal=296.15
    "Design air inlet temperature of cooling coil";
  parameter Modelica.Units.SI.MassFraction wCooCoiAirEnt_nominal=0.012
    "Design humidity ratio of inlet air of cooling coil (in kg/kg dry air)";

  parameter Modelica.Units.SI.MassFlowRate mHeaCoiWat_flow_nominal(final min=0,
      final start=0) "Nominal mass flow rate of heating hot water";

  parameter Modelica.Units.SI.PressureDifference dpHeaCoiWat_nominal(
      displayUnit="Pa", final start=0)
    "Total pressure difference across heating coil (water side)";

  parameter Modelica.Units.SI.PressureDifference dpHeaCoiVal_nominal(
      displayUnit="Pa") =dpHeaCoiWat_nominal
    "Design pressure drop of heating water valve";

  parameter Modelica.Units.SI.PressureDifference dpAir_nominal(displayUnit="Pa")
    "Total pressure difference across supply and return ports in air loop";

  parameter Modelica.Units.SI.MassFlowRate mCooCoiWat_flow_nominal
    "Nominal mass flow rate of chilled water";

  parameter Modelica.Units.SI.PressureDifference dpCooCoiWat_nominal(
      displayUnit="Pa")
    "Total pressure difference across cooling coil (water side)";

  parameter Modelica.Units.SI.PressureDifference dpCooCoiVal_nominal(
      displayUnit="Pa") = dpCooCoiWat_nominal
    "Design pressure drop of chilled water valve";

  parameter Modelica.Units.SI.MassFlowRate mAir_flow_nominal
    "Nominal mass flow rate of supply air";

  Buildings.Controls.OBC.CDL.Interfaces.RealInput uHea(
    final min=0, final max=1, final unit="1") if have_hea
    "Heating loop control signal";

  Buildings.Controls.OBC.CDL.Interfaces.RealInput uCoo(
    final min=0, final max=1, final unit="1")
    "Cooling loop control signal";

  Buildings.Controls.OBC.CDL.Interfaces.RealInput uFan(
    final min=0, final max=1, final unit="1")
    "Fan normalized speed control signal";

  Buildings.Controls.OBC.CDL.Interfaces.RealOutput yFan_actual(
    final unit="1",
    displayUnit="1")
    "Normalized actual fan speed signal";

  Buildings.Controls.OBC.CDL.Interfaces.RealOutput TAirSup(
    final unit="K",
    displayUnit="degC",
    final quantity="ThermodynamicTemperature")
    "Measured supply air temperature";

  Modelica.Fluid.Interfaces.FluidPort_a port_air_a(
    redeclare final package Medium = MediumA)
    "Return air port from zone";

  Modelica.Fluid.Interfaces.FluidPort_b port_air_b(
    redeclare final package Medium = MediumA)
    "Supply air port to the zone";

  Modelica.Fluid.Interfaces.FluidPort_a port_CHW_a(
    redeclare package Medium = Buildings.Media.Water)
    "Chilled water supply port";

  Modelica.Fluid.Interfaces.FluidPort_b port_CHW_b(
    redeclare final package Medium = Buildings.Media.Water)
    "Chilled water return port";

  Modelica.Fluid.Interfaces.FluidPort_a port_HW_a(
    redeclare final package Medium = Buildings.Media.Water) if have_hotWat
    "Hot water supply port";

  Modelica.Fluid.Interfaces.FluidPort_b port_HW_b(
    redeclare final package Medium = Buildings.Media.Water) if have_hotWat
    "Hot water return port";

  Buildings.Fluid.Sensors.TemperatureTwoPort TAirHea(
    redeclare final package Medium = MediumA,
    final m_flow_nominal=mAir_flow_nominal)
    "Heating coil discharge air temperature sensor";

  Buildings.Fluid.HeatExchangers.DryCoilEffectivenessNTU hex(
    redeclare final package Medium1 = MediumHW,
    redeclare final package Medium2 = MediumA,
    final m1_flow_nominal=mHeaCoiWat_flow_nominal,
    final m2_flow_nominal=mAir_flow_nominal,
    show_T=true,
    final dp1_nominal=0,
    final dp2_nominal=0,
    configuration=Buildings.Fluid.Types.HeatExchangerConfiguration.CounterFlow,
    use_Q_flow_nominal=true,
    final Q_flow_nominal=QHeaCoi_flow_nominal,
    final T_a1_nominal=THeaCoiWatSup_nominal,
    final T_a2_nominal=THeaCoiAirEnt_nominal) if have_hotWat
    "Hot water heating coil";

  WaterValve valHW(
    redeclare final package Medium = MediumHW,
    final m_flow_nominal=mHeaCoiWat_flow_nominal,
    final dpValve_nominal=dpHeaCoiVal_nominal,
    dpFixed_nominal=dpHeaCoiWat_nominal) if have_hotWat
    "Hot water flow control valve";

  Buildings.Fluid.HeatExchangers.WetCoilEffectivenessNTU hexWetNtu(
    redeclare final package Medium1 = MediumCHW,
    redeclare final package Medium2 = MediumA,
    final m1_flow_nominal=mCooCoiWat_flow_nominal,
    final m2_flow_nominal=mAir_flow_nominal,
    show_T=true,
    final dp1_nominal=0,
    final dp2_nominal=0,
    use_Q_flow_nominal=true,
    final Q_flow_nominal=QCooCoi_flow_nominal,
    final T_a1_nominal=TCooCoiWatEnt_nominal,
    final T_a2_nominal=TCooCoiAirEnt_nominal,
    final w_a2_nominal=wCooCoiAirEnt_nominal,
    final energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial)
    "Chilled-water cooling coil";

  WaterValve valCHW(
    redeclare final package Medium = MediumCHW,
    final m_flow_nominal=mCooCoiWat_flow_nominal,
    final dpValve_nominal=dpCooCoiVal_nominal,
    dpFixed_nominal=dpCooCoiWat_nominal) "Chilled-water flow control valve";

  Buildings.Fluid.Sensors.TemperatureTwoPort TAirLvg(
    redeclare final package Medium = MediumA,
    final m_flow_nominal=mAir_flow_nominal)
    "Supply air temperature sensor";

  Buildings.Fluid.Movers.Preconfigured.SpeedControlled_y fan(
    redeclare final package Medium = MediumA,
    final energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial,
    addPowerToMedium=true,
    final m_flow_nominal=mAir_flow_nominal,
    final dp_nominal=dpAir_nominal)
    "Supply fan";

  AirPath totResAir(
    redeclare final package Medium = MediumA,
    final m_flow_nominal = mAir_flow_nominal,
    final dp_nominal = dpAir_nominal,
    final allowFlowReversal = true)
    "Total resistance of air path";

  Buildings.Fluid.HeatExchangers.HeaterCooler_u heaCoiEle(
    redeclare final package Medium = MediumA,
    final m_flow_nominal=mAir_flow_nominal,
    show_T=true,
    final dp_nominal=0,
    final Q_flow_nominal=QHeaCoi_flow_nominal,
    energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial)
    if have_heaEle
    "Electric heating coil";

protected
  final parameter Boolean have_hotWat=(heaCoiTyp ==Buildings.Controls.OBC.ASHRAE.G36.Types.HeatingCoil.WaterBased)
    "True if a hot water heating coil exists";

  final parameter Boolean have_heaEle=(heaCoiTyp ==Buildings.Controls.OBC.ASHRAE.G36.Types.HeatingCoil.Electric)
    "True if an electric heating coil exists";

  final parameter Boolean have_hea=have_hotWat or have_heaEle
    "True if a heating coil exists";

  Buildings.Fluid.FixedResistances.LosslessPipe pipByp(
    redeclare final package Medium = MediumA,
    final m_flow_nominal=mAir_flow_nominal,
    final allowFlowReversal=true) if not have_hea
    "Bypass when heating coil is absent";

equation
  connect(valHW.port_a, hex.port_b1);
  connect(hex.port_b2, TAirHea.port_a);
  connect(uHea, valHW.y);
  connect(valCHW.port_a, hexWetNtu.port_b1);
  connect(TAirHea.port_b, hexWetNtu.port_a2);
  connect(fan.port_b, TAirLvg.port_a);
  connect(uCoo, valCHW.y);
  connect(hexWetNtu.port_b2, totResAir.port_a);
  connect(heaCoiEle.port_b, TAirHea.port_a);
  connect(uHea, heaCoiEle.u);
  connect(TAirLvg.T, TAirSup);
  connect(totResAir.port_b, fan.port_a);
  connect(pipByp.port_b, TAirHea.port_a);
  connect(uFan, fan.y);
  connect(fan.y_actual, yFan_actual);
  connect(hex.port_a1, port_HW_a);
  connect(valHW.port_b, port_HW_b);
  connect(hexWetNtu.port_a1, port_CHW_a);
  connect(valCHW.port_b, port_CHW_b);
  connect(port_air_a, pipByp.port_a);
  connect(port_air_a, heaCoiEle.port_a);
  connect(port_air_a, hex.port_a2);
  connect(TAirLvg.port_b, port_air_b);
end StudioFourPipe;
