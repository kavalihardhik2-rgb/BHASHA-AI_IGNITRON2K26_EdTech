"""Science Around My Village: five interactive simulations (BHASHA AI 3.0, module 5).

Bicycle (friction and motion), hand water pump (pressure and work), solar panel (energy conversion), pressure cooker
(pressure and boiling point) and gravity irrigation (fluid flow). Every number comes from a stated formula with
stated assumptions. They are simplified school models, not engineering tools, and say so.

All learner-facing text is in TEXT (English), with observations as templates such as "{top_speed} km/h", so the
whole text can be translated once per language while the numbers stay exact.
"""
from __future__ import annotations

import math
from typing import Any

from bhasha_shared.errors import AppError

G = 9.81          # m/s²
RHO_WATER = 1000  # kg/m³
RHO_AIR = 1.2     # kg/m³


def _r(x: float, n: int = 2) -> float:
    return round(float(x) + 0.0, n)


# ===================================================================================================== definitions
SURFACES = {  # tyre-road grip (static friction) and rolling resistance, typical values for a bicycle tyre
    "dry_tar": {"mu": 0.7, "crr": 0.005},
    "wet_tar": {"mu": 0.4, "crr": 0.006},
    "gravel": {"mu": 0.5, "crr": 0.015},
    "mud": {"mu": 0.3, "crr": 0.04},
}
METHODS = {"flood": 0.5, "furrow": 0.65, "drip": 0.9}  # share of water that reaches the roots

SIMS: dict[str, dict] = {
    "bicycle": {
        "icon": "🚲", "subject": "Physics", "classes": [7, 8, 9],
        "controls": [
            {"id": "pedal_force", "unit": "N", "min": 0, "max": 400, "step": 10, "default": 150},
            {"id": "surface", "options": list(SURFACES), "default": "dry_tar"},
            {"id": "brake_force", "unit": "N", "min": 0, "max": 1000, "step": 10, "default": 300},
            {"id": "slope", "unit": "°", "min": -8, "max": 8, "step": 1, "default": 0},
            {"id": "brake_speed", "unit": "km/h", "min": 5, "max": 35, "step": 1, "default": 20},
        ],
    },
    "water_pump": {
        "icon": "🚰", "subject": "Physics", "classes": [8, 9],
        "controls": [
            {"id": "pump_force", "unit": "N", "min": 20, "max": 400, "step": 10, "default": 150},
            {"id": "water_depth", "unit": "m", "min": 1, "max": 15, "step": 0.5, "default": 6},
            {"id": "pipe_diameter", "unit": "mm", "min": 15, "max": 75, "step": 5, "default": 32},
        ],
    },
    "solar_panel": {
        "icon": "☀️", "subject": "Physics", "classes": [7, 8, 10],
        "controls": [
            {"id": "light", "unit": "W/m²", "min": 0, "max": 1000, "step": 50, "default": 800},
            {"id": "angle", "unit": "°", "min": 0, "max": 90, "step": 5, "default": 20},
            {"id": "shade", "unit": "%", "min": 0, "max": 100, "step": 5, "default": 0},
        ],
    },
    "pressure_cooker": {
        "icon": "🍲", "subject": "Physics + Chemistry", "classes": [9, 10, 11],
        "controls": [
            {"id": "heat", "unit": "W", "min": 500, "max": 2500, "step": 100, "default": 1500},
            {"id": "pressure", "unit": "kPa", "min": 0, "max": 100, "step": 10, "default": 100},
            {"id": "time", "unit": "min", "min": 1, "max": 30, "step": 1, "default": 15},
        ],
    },
    "irrigation": {
        "icon": "💧", "subject": "Physics + Environmental Science", "classes": [6, 7, 8, 9],
        "controls": [
            {"id": "water_level", "unit": "m", "min": 0.5, "max": 5, "step": 0.1, "default": 2},
            {"id": "opening", "unit": "mm", "min": 10, "max": 60, "step": 5, "default": 25},
            {"id": "pipe_angle", "unit": "°", "min": 0, "max": 30, "step": 1, "default": 5},
            {"id": "method", "options": list(METHODS), "default": "furrow"},
        ],
    },
}

TEXT: dict[str, dict[str, Any]] = {
    "bicycle": {
        "title": "Bicycle: friction and motion",
        "intro": "Push the pedals, choose the road and squeeze the brakes. See how force, friction and slope change "
                 "speed, and how far the bicycle needs to stop.",
        "concepts": ["Motion", "Force", "Friction", "Speed", "Acceleration", "Braking", "Energy"],
        "controls": {"pedal_force": "Pedalling force (push on the pedal)", "surface": "Road surface",
                     "brake_force": "Brake force (at the wheel)", "slope": "Slope (+ uphill, − downhill)",
                     "brake_speed": "Speed when you start braking"},
        "options": {"dry_tar": "Dry tar road", "wet_tar": "Wet tar road", "gravel": "Gravel road", "mud": "Muddy path"},
        "results": {"drive_force": "Forward force at the wheel", "resistance": "Friction and slope force at start",
                    "acceleration": "Acceleration from rest", "top_speed": "Speed after 20 s of pedalling",
                    "brake_decel": "Braking deceleration", "braking_distance": "Braking distance",
                    "braking_time": "Time to stop", "kinetic_energy": "Kinetic energy when braking starts",
                    "heat": "Work done by brakes and tyres (heat)"},
        "formulas": {"drive": "Forward force", "newton": "Newton's second law", "rolling": "Rolling friction",
                     "brake": "Braking distance", "ke": "Kinetic energy"},
        "observations": {
            "accelerates": "The forward force ({drive_force} N) is bigger than friction and slope ({resistance} N), so "
                           "the bicycle speeds up at {acceleration} m/s² and reaches {top_speed} km/h in 20 s.",
            "cannot_start": "Friction and slope ({resistance} N) are bigger than the forward force ({drive_force} "
                            "N), so the bicycle cannot get going: push harder or choose a flatter road.",
            "steady": "The forces almost balance, so the bicycle hardly moves.",
            "stops": "Braking from {brake_speed} km/h, it stops in {braking_distance} m, in {braking_time} s.",
            "skid": "The brake force is more than the road's grip allows: the wheel locks and skids. Grip, not the "
                    "brake, now limits the stopping distance.",
            "no_stop": "Going downhill, the brakes cannot overcome the slope: the bicycle does not stop.",
            "energy": "{kinetic_energy} J of kinetic energy: about {heat} J becomes heat in the brakes and tyres, the rest "
                      "goes into air drag (and the slope).",
        },
        "assumptions": ["Mass of rider and bicycle: 80 kg.",
                        "Crank 0.17 m, gears 44:16, wheel radius 0.34 m: the wheel force is about 0.18 × pedal force.",
                        "Air drag ½ρC_dAv² with C_dA = 0.5 m² (upright rider).",
                        "Brakes on both wheels; road grip limits braking to μ × weight.",
                        "Pedalling force is an average over the whole turn of the pedals."],
        "questions": [
            {"q": "On which road does a bicycle need the longest distance to stop with the same brakes?",
             "options": ["Dry tar road", "Muddy path", "Both the same"], "answer": 1,
             "why": "Mud has less grip (lower friction), so the brakes cannot slow the bicycle as quickly."},
            {"q": "If you double your speed, the braking distance becomes about…",
             "options": ["the same", "two times longer", "four times longer"], "answer": 2,
             "why": "Braking distance = v² ÷ 2a: it grows with the square of the speed."},
            {"q": "Where does the kinetic energy go when you brake?", "options": ["It becomes heat", "It disappears",
                                                                                "It becomes sound only"], "answer": 0,
             "why": "Friction at the brake pads and tyres turns kinetic energy into heat."},
        ],
    },
    "water_pump": {
        "title": "Hand water pump: pressure and work",
        "intro": "Push the handle to lift water from under the ground. See how depth, force and pipe size change the "
                 "pressure needed and the water you get.",
        "concepts": ["Pressure", "Mechanical energy", "Work", "Fluid movement"],
        "controls": {"pump_force": "Your push on the handle", "water_depth": "Depth of water below the spout",
                     "pipe_diameter": "Pipe diameter"},
        "options": {},
        "results": {"piston_force": "Force on the piston (lever × 5)", "pressure_needed": "Pressure needed to lift water",
                    "pressure_made": "Pressure your push makes", "max_lift": "Highest lift with this push",
                    "flow": "Water per minute", "friction_loss": "Extra height lost to pipe friction",
                    "work_100l": "Work to lift 100 litres", "power": "Your power while pumping"},
        "formulas": {"lever": "Lever", "pressure": "Pressure of a water column", "work": "Work against gravity",
                     "friction": "Pipe friction (Darcy)"},
        "observations": {
            "lifts": "Your push makes {pressure_made} kPa, more than the {pressure_needed} kPa needed: water comes out, "
                     "about {flow} litres a minute.",
            "too_weak": "Your push makes only {pressure_made} kPa but {pressure_needed} kPa is needed: no water comes "
                        "out. Push harder or use a longer handle.",
            "suction_limit": "Water is {water_depth} m down. Air pressure can push water up at most about 10.3 m into "
                             "a suction pump, so this pump cannot work at any force: deep wells need a pump down in "
                             "the water.",
            "pipe": "A narrow pipe adds friction: {friction_loss} m of extra lift is lost to it.",
            "work": "Lifting 100 litres takes {work_100l} J of work, like lifting a 100 kg sack {water_depth} m high.",
        },
        "assumptions": ["Suction hand pump with a 5 : 1 handle and a 75 mm piston, 0.15 m stroke, 30 strokes a minute.",
                        "Water density 1000 kg/m³; g = 9.81 m/s².",
                        "Pipe length = depth + 3 m, friction factor 0.03.",
                        "No leaks; the piston seal is perfect."],
        "questions": [
            {"q": "Why can't a suction pump lift water from 15 m down?", "options": [
                "Air pressure can only push water up about 10 m", "The pipe is too long", "Water is too heavy to move"],
             "answer": 0, "why": "The pump only lowers the pressure; air pressure (about 101 kPa) pushes water up, "
                                 "which balances a column of about 10.3 m."},
            {"q": "If the water is twice as deep, the pressure needed is…", "options": ["half", "the same", "double"],
             "answer": 2, "why": "p = ρgh: pressure grows in proportion to the depth."},
        ],
    },
    "solar_panel": {
        "title": "Solar panel: light into electricity",
        "intro": "Change the sunlight, tilt the panel and add shade. See how much electricity a farm solar panel makes.",
        "concepts": ["Solar energy", "Light intensity", "Energy conversion", "Electricity"],
        "controls": {"light": "Sunlight intensity", "angle": "Angle away from facing the sun",
                     "shade": "Panel in shade"},
        "options": {},
        "results": {"light_on_panel": "Light power falling on the panel", "electric_power": "Electrical power out",
                    "heat": "Turned into heat", "daily_energy": "Energy in a day (5 sunny hours)",
                    "led_bulbs": "9 W LED bulbs it can light", "pump_minutes": "Minutes of a 750 W pump per day"},
        "formulas": {"incident": "Light on a tilted panel", "electric": "Electrical output", "energy": "Energy = power × time"},
        "observations": {
            "makes": "The panel turns {light_on_panel} W of light into {electric_power} W of electricity; the rest, "
                     "{heat} W, becomes heat.",
            "angle": "Tilting it {angle}° away from the sun keeps only {cos_share}% of the light it could catch.",
            "shade": "Shade on {shade}% of the panel cuts the output by the same share in this simple model; on real "
                     "panels even a little shade can cut more.",
            "dark": "No light, no electricity: solar panels need light, not heat.",
            "use": "In 5 sunny hours it gives {daily_energy} Wh: enough for {led_bulbs} LED bulbs, or a 750 W pump for "
                   "{pump_minutes} minutes.",
        },
        "assumptions": ["One panel of 1.6 m² with 18% efficiency (a typical silicon panel).",
                        "Output is proportional to light × cos(angle) × unshaded share.",
                        "Panel temperature and wiring losses are ignored.",
                        "A day is counted as 5 hours of this light."],
        "questions": [
            {"q": "When does the panel make the most electricity?", "options": [
                "When it faces the sun directly", "When it is hot", "When it is tilted 90° away"], "answer": 0,
             "why": "Facing the sun, the panel catches the most light (cos 0° = 1)."},
            {"q": "A solar panel changes…", "options": ["light energy into electrical energy",
                                                        "heat energy into light", "electricity into light"],
             "answer": 0, "why": "Solar cells free electric charges when light falls on them."},
        ],
    },
    "pressure_cooker": {
        "title": "Pressure cooker: pressure and boiling point",
        "intro": "Turn up the heat and the pressure. See why food cooks faster when steam is trapped.",
        "concepts": ["Heat transfer", "Pressure", "Temperature", "Boiling point"],
        "controls": {"heat": "Stove heat", "pressure": "Extra pressure inside (above air pressure)",
                     "time": "Cooking time"},
        "options": {},
        "results": {"boiling_point": "Boiling point inside", "time_to_boil": "Time to reach boiling",
                    "steam": "Water turned to steam", "speedup": "Cooking speed compared with an open pot",
                    "open_pot_minutes": "Same cooking in an open pot", "energy": "Energy used"},
        "formulas": {"clausius": "Boiling point and pressure (Clausius–Clapeyron)", "heat": "Heat to warm water",
                     "rate": "Cooking speed (rule of thumb)"},
        "observations": {
            "boils_higher": "At {pressure} kPa extra pressure, water boils at {boiling_point} °C instead of 100 °C.",
            "faster": "Food cooks about {speedup} times faster: {time} min here is like {open_pot_minutes} min in an "
                      "open pot.",
            "not_boiling": "The water has not reached {boiling_point} °C yet ({time_to_boil} min needed): cook longer "
                           "or use more heat.",
            "steam": "{steam} g of water turned to steam and left through the weight (whistle).",
            "safety": "Never block the safety valve: trapped steam pressure can burst the cooker.",
        },
        "assumptions": ["1 kg of water starting at 25 °C; 60% of the stove's heat reaches the water.",
                        "Air pressure 101.3 kPa; latent heat of vaporisation 2260 kJ/kg (40.7 kJ/mol).",
                        "Cooking speed doubles for every 10 °C rise (a common rule of thumb for food).",
                        "The cooker holds its set pressure once it boils; extra heat makes steam."],
        "questions": [
            {"q": "Why does food cook faster in a pressure cooker?", "options": [
                "Higher pressure raises the boiling point", "It has more water", "Steam is colder"],
             "answer": 0, "why": "At higher pressure water boils at about 120 °C, and food cooks faster when hotter."},
            {"q": "At a hill station, water boils below 100 °C because…", "options": [
                "air pressure is lower", "the water is cleaner", "the stove is weaker"], "answer": 0,
             "why": "Lower pressure lowers the boiling point."},
        ],
    },
    "irrigation": {
        "title": "Irrigation: gravity and water flow",
        "intro": "Let water flow from a raised tank to the field. Change the water level, the pipe opening, the slope and "
                 "the irrigation method.",
        "concepts": ["Gravity", "Fluid flow", "Pressure", "Water conservation"],
        "controls": {"water_level": "Water level in the tank (above the outlet)", "opening": "Pipe opening",
                     "pipe_angle": "Pipe slope down to the field", "method": "Irrigation method"},
        "options": {"flood": "Flood irrigation", "furrow": "Furrow irrigation", "drip": "Drip irrigation"},
        "results": {"pressure": "Water pressure at the outlet", "head": "Total height difference",
                    "speed": "Water speed at the outlet", "flow": "Flow rate", "empty_minutes": "Time to empty the tank",
                    "useful_share": "Water that reaches the roots", "useful_litres": "Useful water from one full tank"},
        "formulas": {"pressure": "Pressure from water height", "torricelli": "Outflow speed (Torricelli)",
                     "flow": "Flow rate", "drain": "Tank emptying"},
        "observations": {
            "flows": "{head} m of height difference pushes water out at {speed} m/s: {flow} litres a minute.",
            "higher": "Pressure at the outlet is {pressure} kPa. A higher water level or a steeper pipe gives faster "
                      "flow, because flow speed grows with √height.",
            "drains": "Flow slows as the tank empties (less height): the full tank empties in {empty_minutes} minutes.",
            "conserve": "With {method_name}, about {useful_share}% of the water reaches the roots: {useful_litres} "
                        "litres of the tank's 2000 litres.",
        },
        "assumptions": ["Tank holds 2000 litres over a 2 m² base; pipe 20 m long to the field.",
                        "Outflow speed √(2gh) × 0.6 (discharge coefficient) for real pipe losses.",
                        "Water reaching the roots: flood 50%, furrow 65%, drip 90% (typical values)."],
        "questions": [
            {"q": "Which irrigation method wastes the least water?", "options": ["Flood", "Furrow", "Drip"],
             "answer": 2, "why": "Drip irrigation puts water right at the roots, so little is lost to evaporation "
                                 "and runoff."},
            {"q": "Why does water flow from the tank to the field without a pump?", "options": [
                "Gravity pulls it down from a higher level", "The pipe pushes it", "Wind blows it"],
             "answer": 0, "why": "Water flows from higher to lower places; the height difference creates pressure."},
        ],
    },
}


# ===================================================================================================== validation
def params_for(sim_id: str, raw: dict) -> dict:
    sim = SIMS.get(sim_id)
    if not sim:
        raise AppError("not_found", "No simulation with that id.", 404)
    out = {}
    for c in sim["controls"]:
        v = raw.get(c["id"], c["default"])
        if "options" in c:
            if v not in c["options"]:
                raise AppError("invalid_input", f"{c['id']} must be one of: {', '.join(c['options'])}.", 422)
            out[c["id"]] = v
            continue
        try:
            v = float(v)
        except (TypeError, ValueError):
            raise AppError("invalid_input", f"{c['id']} must be a number.", 422)
        if not math.isfinite(v) or not c["min"] <= v <= c["max"]:
            raise AppError("invalid_input", f"{c['id']} must be between {c['min']} and {c['max']}.", 422)
        out[c["id"]] = v
    return out


def _res(rid: str, value: float, unit: str) -> dict:
    return {"id": rid, "value": value, "unit": unit}


def _f(fid: str, formula: str, substituted: str) -> dict:
    return {"id": fid, "formula": formula, "substituted": substituted}


def _obs(key: str, **values) -> dict:
    return {"key": key, "values": {k: v for k, v in values.items()}}


# ===================================================================================================== bicycle
BIKE_MASS = 80.0
DRIVE_RATIO = 0.17 * 16 / 44 / 0.34  # crank length × gear ratio ÷ wheel radius ≈ 0.18
CDA = 0.5


def bicycle(p: dict) -> dict:
    """Two experiments on the same road: (1) pedal from rest for 20 s, (2) brake from a chosen speed.
    Keeping them apart means road surfaces can be compared fairly at the same braking speed."""
    m, theta = BIKE_MASS, math.radians(p["slope"])
    surf = SURFACES[p["surface"]]
    drive = p["pedal_force"] * DRIVE_RATIO
    weight_n = m * G * math.cos(theta)
    rolling = surf["crr"] * weight_n
    gravity_along = m * G * math.sin(theta)  # + uphill opposes motion

    def resist(v):
        return rolling + 0.5 * RHO_AIR * CDA * v * v + gravity_along

    dt = 0.05
    # (1) Pedalling from rest. A bicycle at rest stays put unless the forward force beats friction and slope.
    t, v, x, pedal = 0.0, 0.0, 0.0, [{"t": 0.0, "v": 0.0, "x": 0.0}]
    a0 = (drive - resist(0.0)) / m
    while t < 20.0 - 1e-9:
        a = (drive - resist(v)) / m
        v = max(0.0, v + a * dt)
        x += v * dt
        t += dt
        if round(t / dt) % 10 == 0:
            pedal.append({"t": _r(t, 1), "v": _r(v * 3.6, 1), "x": _r(x, 1)})
    top = v
    # (2) Braking from the chosen speed. The road's grip limits the braking force (wheels skid beyond it).
    vb = p["brake_speed"] / 3.6
    grip = surf["mu"] * weight_n
    skid = p["brake_force"] > grip
    brake = grip * 0.8 if skid else p["brake_force"]  # sliding friction is about 80% of static grip
    decel_const = (brake + rolling + gravity_along) / m  # without air drag, for the textbook formula
    stops = decel_const > 0
    t, v, x, braking = 0.0, vb, 0.0, [{"t": 0.0, "v": _r(vb * 3.6, 1), "x": 0.0}]
    if stops:
        while v > 0 and t < 120:
            v = max(0.0, v - (brake + resist(v)) / m * dt)
            x += v * dt
            t += dt
            if round(t / dt) % 2 == 0 or v == 0:
                braking.append({"t": _r(t, 2), "v": _r(v * 3.6, 1), "x": _r(x, 2)})
    distance, t_b = (x, t) if stops else (None, None)
    ke = 0.5 * m * vb ** 2
    heat = (brake + rolling) * distance if stops else None  # work done by the brakes and tyres
    d_formula = vb ** 2 / (2 * decel_const) if stops else None
    results = [
        _res("drive_force", _r(drive, 1), "N"), _res("resistance", _r(rolling + gravity_along, 1), "N"),
        _res("acceleration", _r(max(a0, 0.0)), "m/s²"), _res("top_speed", _r(top * 3.6, 1), "km/h"),
        _res("brake_decel", _r(decel_const), "m/s²"),
        _res("braking_distance", _r(distance, 1) if stops else None, "m"),
        _res("braking_time", _r(t_b, 1) if stops else None, "s"), _res("kinetic_energy", round(ke), "J"),
        _res("heat", round(heat) if stops else None, "J"),
    ]
    obs = []
    net = drive - (rolling + gravity_along)
    obs.append(_obs("accelerates" if net > 1 else "cannot_start" if net < -1 else "steady", drive_force=_r(drive, 1),
                    resistance=_r(rolling + gravity_along, 1), acceleration=_r(a0), top_speed=_r(top * 3.6, 1)))
    if skid:
        obs.append(_obs("skid"))
    if not stops:
        obs.append(_obs("no_stop"))
    elif vb > 0:
        obs.append(_obs("stops", brake_speed=round(p["brake_speed"]), braking_distance=_r(distance, 1),
                        braking_time=_r(t_b, 1)))
        obs.append(_obs("energy", kinetic_energy=round(ke), heat=round(heat)))
    formulas = [
        _f("drive", "F_wheel = F_pedal × (crank ÷ wheel radius) × (rear teeth ÷ front teeth)",
           f"{p['pedal_force']:g} × (0.17 ÷ 0.34) × (16 ÷ 44) = {drive:.1f} N"),
        _f("rolling", "F_rolling = C_rr × m × g × cos θ", f"{surf['crr']} × {m:g} × 9.81 × cos {p['slope']:g}° = {rolling:.1f} N"),
        _f("newton", "a = F_net ÷ m", f"({drive:.1f} − {rolling + gravity_along:.1f}) ÷ {m:g} = {a0:.2f} m/s² "
                                      + ("(at the start; air drag grows with speed)" if a0 > 0 else
                                         "(not positive: the bicycle stays at rest, so the acceleration is 0)")),
        _f("brake", "d = v² ÷ (2a)", f"{vb:.2f}² ÷ (2 × {decel_const:.2f}) = {d_formula:.1f} m (without air drag)"
           if stops else "The brakes cannot overcome the slope, so there is no stopping distance."),
        _f("ke", "KE = ½ m v²", f"½ × {m:g} × {vb:.2f}² = {ke:.0f} J"),
    ]
    return {"results": results, "series": {"pedal": pedal, "brake": braking}, "observations": obs,
            "formulas": formulas, "state": {"skid": skid, "stops": stops, "slope": p["slope"],
                                            "surface": p["surface"]}}


# ===================================================================================================== water pump
LEVER, PISTON_D, STROKE, STROKES_PER_MIN = 5.0, 0.075, 0.15, 30
SUCTION_LIMIT = 101_325 / (RHO_WATER * G)  # ≈ 10.33 m


def water_pump(p: dict) -> dict:
    a_piston = math.pi * PISTON_D ** 2 / 4
    f_piston = p["pump_force"] * LEVER
    p_made = f_piston / a_piston
    q = a_piston * STROKE * STROKES_PER_MIN / 60  # m³/s while pumping
    d = p["pipe_diameter"] / 1000
    v_pipe = q / (math.pi * d * d / 4)
    length = p["water_depth"] + 3
    h_f = 0.03 * (length / d) * v_pipe ** 2 / (2 * G)
    head = p["water_depth"] + h_f
    p_needed = RHO_WATER * G * head
    beyond_suction = p["water_depth"] > SUCTION_LIMIT
    lifts = p_made >= p_needed and not beyond_suction
    max_lift = min(p_made / (RHO_WATER * G), SUCTION_LIMIT)
    flow_lpm = q * 60_000 if lifts else 0.0
    work_100 = 100 * G * head  # 100 kg of water
    power = RHO_WATER * G * head * q if lifts else 0.0
    results = [_res("piston_force", round(f_piston), "N"), _res("pressure_needed", _r(p_needed / 1000, 1), "kPa"),
               _res("pressure_made", _r(p_made / 1000, 1), "kPa"), _res("max_lift", _r(max_lift, 1), "m"),
               _res("flow", _r(flow_lpm, 1), "L/min"), _res("friction_loss", _r(h_f), "m"),
               _res("work_100l", round(work_100), "J"), _res("power", round(power), "W")]
    obs = [_obs("suction_limit", water_depth=_r(p["water_depth"], 1)) if beyond_suction else
           _obs("lifts", pressure_made=_r(p_made / 1000, 1), pressure_needed=_r(p_needed / 1000, 1), flow=_r(flow_lpm, 1))
           if lifts else _obs("too_weak", pressure_made=_r(p_made / 1000, 1), pressure_needed=_r(p_needed / 1000, 1))]
    if h_f > 0.05:
        obs.append(_obs("pipe", friction_loss=_r(h_f)))
    obs.append(_obs("work", work_100l=round(work_100), water_depth=_r(p["water_depth"], 1)))
    formulas = [
        _f("lever", "F_piston = F_hand × lever ratio", f"{p['pump_force']:g} × 5 = {f_piston:.0f} N"),
        _f("pressure", "p = ρ g h", f"1000 × 9.81 × {head:.2f} = {p_needed / 1000:.1f} kPa"),
        _f("friction", "h_f = f (L ÷ D) v² ÷ 2g", f"0.03 × ({length:g} ÷ {d:.3f}) × {v_pipe:.2f}² ÷ 19.62 = {h_f:.2f} m"),
        _f("work", "W = m g h", f"100 × 9.81 × {head:.2f} = {work_100:.0f} J"),
    ]
    return {"results": results, "series": [], "observations": obs, "formulas": formulas,
            "state": {"lifts": lifts, "beyond_suction": beyond_suction, "fill": min(1.0, p_made / p_needed)}}


# ===================================================================================================== solar panel
PANEL_AREA, PANEL_EFF, SUN_HOURS = 1.6, 0.18, 5


def solar_panel(p: dict) -> dict:
    cos_a = math.cos(math.radians(p["angle"]))
    incident = p["light"] * PANEL_AREA * cos_a
    electric = incident * PANEL_EFF * (1 - p["shade"] / 100)
    heat = incident - electric
    daily = electric * SUN_HOURS
    results = [_res("light_on_panel", round(incident), "W"), _res("electric_power", round(electric), "W"),
               _res("heat", round(heat), "W"), _res("daily_energy", round(daily), "Wh"),
               _res("led_bulbs", int(electric // 9), "bulbs"), _res("pump_minutes", round(daily / 750 * 60), "min")]
    obs = []
    if p["light"] == 0 or p["shade"] == 100:
        obs.append(_obs("dark"))
    else:
        obs.append(_obs("makes", light_on_panel=round(incident), electric_power=round(electric), heat=round(heat)))
        if p["angle"] > 0:
            obs.append(_obs("angle", angle=round(p["angle"]), cos_share=round(cos_a * 100)))
        if p["shade"] > 0:
            obs.append(_obs("shade", shade=round(p["shade"])))
        obs.append(_obs("use", daily_energy=round(daily), led_bulbs=int(electric // 9), pump_minutes=round(daily / 750 * 60)))
    formulas = [
        _f("incident", "P_light = G × A × cos θ", f"{p['light']:g} × 1.6 × cos {p['angle']:g}° = {incident:.0f} W"),
        _f("electric", "P = P_light × η × (1 − shade)", f"{incident:.0f} × 0.18 × {1 - p['shade'] / 100:.2f} = {electric:.0f} W"),
        _f("energy", "E = P × t", f"{electric:.0f} W × 5 h = {daily:.0f} Wh"),
    ]
    series = [{"angle": a, "power": round(p["light"] * PANEL_AREA * math.cos(math.radians(a)) * PANEL_EFF *
                                          (1 - p["shade"] / 100))} for a in range(0, 91, 10)]
    return {"results": results, "series": series, "observations": obs, "formulas": formulas,
            "state": {"cos": _r(cos_a, 3), "share": _r(electric / (1000 * PANEL_AREA * PANEL_EFF), 3)}}


# ===================================================================================================== pressure cooker
P_ATM, L_MOLAR, R_GAS, T0 = 101.325, 40_700, 8.314, 373.15
WATER_KG, C_WATER, L_VAP, START_C, STOVE_EFF = 1.0, 4186, 2_260_000, 25.0, 0.6


def boiling_point_c(gauge_kpa: float) -> float:
    """Clausius–Clapeyron: 1/T = 1/T0 − (R/L) ln(P/P0)."""
    p_abs = P_ATM + gauge_kpa
    return 1 / (1 / T0 - (R_GAS / L_MOLAR) * math.log(p_abs / P_ATM)) - 273.15


def pressure_cooker(p: dict) -> dict:
    tb = boiling_point_c(p["pressure"])
    useful_w = p["heat"] * STOVE_EFF
    q_heat = WATER_KG * C_WATER * (tb - START_C)
    t_boil = q_heat / useful_w  # s
    total = p["time"] * 60
    boiling_s = max(0.0, total - t_boil)
    steam_g = useful_w * boiling_s / L_VAP * 1000
    speedup = 2 ** ((tb - 100) / 10)
    open_equiv = boiling_s / 60 * speedup
    energy_kwh = p["heat"] * total / 3_600_000
    series = []
    for k in range(0, 31):
        ts = total * k / 30
        temp = START_C + useful_w * ts / (WATER_KG * C_WATER) if ts < t_boil else tb
        series.append({"t": _r(ts / 60, 1), "temp": _r(min(temp, tb), 1)})
    results = [_res("boiling_point", _r(tb, 1), "°C"), _res("time_to_boil", _r(t_boil / 60, 1), "min"),
               _res("steam", round(steam_g), "g"), _res("speedup", _r(speedup, 1), "×"),
               _res("open_pot_minutes", round(open_equiv), "min"), _res("energy", _r(energy_kwh, 2), "kWh")]
    obs = [_obs("boils_higher", pressure=round(p["pressure"]), boiling_point=_r(tb, 1))]
    if boiling_s <= 0:
        obs.append(_obs("not_boiling", boiling_point=_r(tb, 1), time_to_boil=_r(t_boil / 60, 1)))
    else:
        obs.append(_obs("faster", speedup=_r(speedup, 1), time=round(boiling_s / 60), open_pot_minutes=round(open_equiv)))
        obs.append(_obs("steam", steam=round(steam_g)))
    obs.append(_obs("safety"))
    formulas = [
        _f("clausius", "1/T = 1/T₀ − (R/L) ln(p/p₀)",
           f"1/T = 1/373.15 − (8.314/40700) ln({P_ATM + p['pressure']:.1f}/101.3) → T = {tb:.1f} °C"),
        _f("heat", "Q = m c ΔT", f"1 × 4186 × ({tb:.1f} − 25) = {q_heat / 1000:.0f} kJ; ÷ {useful_w:.0f} W = {t_boil / 60:.1f} min"),
        _f("rate", "speed-up = 2^((T − 100)/10)", f"2^(({tb:.1f} − 100)/10) = {speedup:.1f}"),
    ]
    return {"results": results, "series": series, "observations": obs, "formulas": formulas,
            "state": {"boiling": boiling_s > 0, "boiling_point": _r(tb, 1)}}


# ===================================================================================================== irrigation
TANK_AREA, TANK_LITRES, PIPE_LEN, CD = 2.0, 2000, 20.0, 0.6


def irrigation(p: dict) -> dict:
    drop = PIPE_LEN * math.sin(math.radians(p["pipe_angle"]))
    head = p["water_level"] + drop
    a_o = math.pi * (p["opening"] / 1000) ** 2 / 4
    v = CD * math.sqrt(2 * G * head)
    q = a_o * v
    # Torricelli draining of the tank (height above outlet falls from the full level to zero; the drop stays):
    # dh/dt = −(Cd·a/A)·√(2g(h + drop)), integrated step by step.
    tank_h = TANK_LITRES / 1000 / TANK_AREA  # 1 m of water when full
    h, t, dt, series = tank_h, 0.0, 5.0, []
    base = max(0.0, p["water_level"] - tank_h)  # tank floor height above the outlet
    while h > 0.001 and t < 6 * 3600:
        rate = CD * a_o * math.sqrt(2 * G * (h + base + drop)) / TANK_AREA
        if round(t / dt) % 24 == 0:
            series.append({"t": _r(t / 60, 1), "level": _r(h, 3), "flow": _r(rate * TANK_AREA * 60_000, 1)})
        h = max(0.0, h - rate * dt)
        t += dt
    series.append({"t": _r(t / 60, 1), "level": 0.0, "flow": 0.0})
    eff = METHODS[p["method"]]
    results = [_res("pressure", _r(RHO_WATER * G * head / 1000, 1), "kPa"), _res("head", _r(head), "m"),
               _res("speed", _r(v), "m/s"), _res("flow", _r(q * 60_000, 1), "L/min"),
               _res("empty_minutes", round(t / 60), "min"), _res("useful_share", round(eff * 100), "%"),
               _res("useful_litres", round(TANK_LITRES * eff), "L")]
    names = TEXT["irrigation"]["options"]
    obs = [_obs("flows", head=_r(head), speed=_r(v), flow=_r(q * 60_000, 1)),
           _obs("higher", pressure=_r(RHO_WATER * G * head / 1000, 1)),
           _obs("drains", empty_minutes=round(t / 60)),
           _obs("conserve", method_name=names[p["method"]], useful_share=round(eff * 100),
                useful_litres=round(TANK_LITRES * eff))]
    formulas = [
        _f("pressure", "p = ρ g h", f"1000 × 9.81 × {head:.2f} = {RHO_WATER * G * head / 1000:.1f} kPa"),
        _f("torricelli", "v = C_d √(2 g h)", f"0.6 × √(2 × 9.81 × {head:.2f}) = {v:.2f} m/s"),
        _f("flow", "Q = A × v", f"{a_o * 1e4:.2f} cm² × {v:.2f} m/s = {q * 60_000:.1f} L/min"),
        _f("drain", "dh/dt = −(C_d a ÷ A) √(2 g h)", f"solved step by step: empty in about {t / 60:.0f} min"),
    ]
    return {"results": results, "series": series, "observations": obs, "formulas": formulas,
            "state": {"head": _r(head), "method": p["method"]}}


RUNNERS = {"bicycle": bicycle, "water_pump": water_pump, "solar_panel": solar_panel,
           "pressure_cooker": pressure_cooker, "irrigation": irrigation}


def run(sim_id: str, raw: dict) -> dict:
    params = params_for(sim_id, raw or {})
    out = RUNNERS[sim_id](params)
    return {"sim": sim_id, "params": params, **out}


def definition(sim_id: str) -> dict:
    if sim_id not in SIMS:
        raise AppError("not_found", "No simulation with that id.", 404)
    s = SIMS[sim_id]
    text = TEXT[sim_id]
    public_text = {k: v for k, v in text.items() if k != "questions"}
    public_text["questions"] = [{"q": q["q"], "options": q["options"]} for q in text["questions"]]
    return {"id": sim_id, "icon": s["icon"], "subject": s["subject"], "classes": s["classes"],
            "controls": s["controls"], "text": public_text}


def check_answers(sim_id: str, answers: list) -> dict:
    if sim_id not in TEXT:
        raise AppError("not_found", "No simulation with that id.", 404)
    qs = TEXT[sim_id]["questions"]
    if len(answers) != len(qs):
        raise AppError("invalid_input", f"Answer all {len(qs)} questions.", 422)
    out = []
    for q, a in zip(qs, answers):
        out.append({"correct": a == q["answer"], "answer": q["answer"], "why": q["why"]})
    return {"score": sum(o["correct"] for o in out), "total": len(qs), "results": out}
