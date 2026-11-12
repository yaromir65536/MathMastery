"""
MathsMastery — checking answers

Answers are checked on the server, not in the browser. That way the
correct answers are never sent to the browser before the student
answers, so they can't be found with the browser's developer tools.
"""

import math
import re


def normalise(text):
    """Tidy an answer so small differences don't count as wrong:
    "  X² + 5x " matches "x²+5x", "−4" (maths minus) matches "-4",
    and "45°" matches "45".
    """
    text = str(text).lower().replace("−", "-").replace("°", "")
    return re.sub(r"\s+", "", text)


def to_number(text):
    try:
        number = float(text)
    except ValueError:
        return None
    return number if math.isfinite(number) else None


def is_correct(given, expected):
    a = normalise(given)
    b = normalise(expected)

    if a == "":
        return False

    # If both are numbers, compare them as numbers so "0.50" = "0.5".
    number_a = to_number(a)
    number_b = to_number(b)
    if number_a is not None and number_b is not None:
        return abs(number_a - number_b) < 1e-9

    return a == b
