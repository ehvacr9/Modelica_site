// Diagnostic only. The two low-flow polynomials intentionally reproduce
// the approximate inverse annotation in Buildings 14.0.0. See README.md.
function forward
input Real x; output Real y;
algorithm y:=x*(0.375+(0.75-0.125*x*x)*x*x);
annotation(Inline=false,inverse(x=backward(y)));
end forward;
function backward
input Real y; output Real x;
algorithm x:=y*(1.40625+(0.15625*y*y-0.5625)*y*y);
annotation(Inline=false);
end backward;
model LowFlow
Real x(start=0.2); Real residual;
equation
forward(x)=0.12+time*0.001;
residual=x*(0.375+(0.75-0.125*x*x)*x*x)-(0.12+time*0.001);
end LowFlow;
