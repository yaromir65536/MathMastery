"""
MathsMastery — make the questions for the extra topics

Writing 60 questions by hand for every topic is slow and easy to get
wrong, so this script makes them: each kind of question is a small
function that picks some numbers, works out the answer with Python, and
(sometimes) makes three wrong options for a multiple-choice question.

Run it from the MathsMastery folder:

    python3 backend/make_questions.py

It rewrites backend/seed.json:
  - every topic gets its category and grade range (from TOPICS below)
  - the topics in GENERATED get 20 new questions per level (the old
    questions for those topics are replaced; other topics are kept)

The random numbers start from a fixed seed, so running it again gives
the same questions. The server adds new questions to the database the
next time it starts.
"""

import json
import random
from decimal import Decimal
from fractions import Fraction
from math import gcd
from pathlib import Path

SEED_PATH = Path(__file__).resolve().parent / "seed.json"
PER_LEVEL = 20

# Every topic, in the order they appear on the page.
# (id, name, icon, category, min grade, max grade, description)
TOPICS = [
    ("arithmetic", "Arithmetic", "+", "Number", 1, 5,
     "Adding, subtracting, multiplying and dividing."),
    ("fractions", "Fractions", "½", "Number", 3, 7,
     "Fractions of amounts, simplifying, adding and multiplying fractions."),
    ("decimals", "Decimals", "0.5", "Number", 4, 7,
     "Adding, multiplying, dividing and rounding decimals."),
    ("percentages", "Percentages", "%", "Number", 6, 8,
     "Percentages of amounts, increases, decreases and percentage change."),
    ("negatives", "Negative numbers", "−", "Number", 6, 8,
     "Adding, subtracting, multiplying and dividing with negative numbers."),
    ("order-of-operations", "Order of operations", "( )", "Number", 5, 8,
     "Brackets, powers, ×, ÷, +, −: do things in the right order (PEMDAS)."),
    ("powers-roots", "Powers & roots", "x²", "Number", 6, 9,
     "Squares, cubes, square roots and the rules of powers."),
    ("algebra", "Algebra", "x", "Algebra", 6, 10,
     "Letters that stand for numbers: substitute, simplify and expand."),
    ("equations", "Equations", "=", "Algebra", 6, 10,
     "Find the missing number that makes both sides equal."),
    ("sequences", "Sequences", "1,2,3", "Algebra", 5, 9,
     "Number patterns, next terms and the nth term."),
    ("inequalities", "Inequalities", "<", "Algebra", 7, 10,
     "Greater than, less than, and solving inequalities."),
    ("ratio", "Ratio & proportion", ":", "Algebra", 6, 8,
     "Simplifying ratios, sharing amounts and scaling recipes."),
    ("angles", "Angles", "∠", "Geometry", 4, 8,
     "Angles on lines, in triangles, around points and in polygons."),
    ("area-perimeter", "Area & perimeter", "▭", "Geometry", 3, 7,
     "Rectangles, triangles, circles and other shapes."),
    ("volume", "Volume & surface area", "▣", "Geometry", 5, 9,
     "Cubes, cuboids, prisms and cylinders."),
    ("coordinates", "Coordinates", "(x,y)", "Geometry", 5, 8,
     "Plotting points, midpoints, distances and gradients."),
    ("trigonometry", "Trigonometry", "△", "Geometry", 8, 12,
     "Angles, right-angled triangles, Pythagoras and SOHCAHTOA."),
    ("averages", "Averages", "x̄", "Statistics", 5, 8,
     "Mean, median, mode and range."),
    ("probability", "Probability", "🎲", "Statistics", 6, 9,
     "How likely things are, from coins and dice to bags of counters."),
]

MINUS = "−"   # the maths minus sign, used in questions


# ---------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------

def num(value):
    """A number as text: 4.50 -> "4.5", 3.0 -> "3", -2 -> "-2"."""
    if isinstance(value, Fraction):
        if value.denominator == 1:
            return str(value.numerator)
        value = Decimal(value.numerator) / Decimal(value.denominator)
    d = Decimal(str(value)).normalize()
    text = format(d, "f")
    return "0" if text in ("-0", "") else text


def show(value):
    """A number as it appears in a question, with a real minus sign."""
    return num(value).replace("-", MINUS)


def frac(f):
    """A fraction as text: Fraction(3, 4) -> "3/4", Fraction(2) -> "2"."""
    f = Fraction(f)
    return str(f.numerator) if f.denominator == 1 else f"{f.numerator}/{f.denominator}"


def sup(n):
    """A small raised number for powers: 3 -> "³"."""
    return str(n).translate(str.maketrans("-0123456789", "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"))


def choice(answer, wrong):
    """A multiple-choice question: the answer plus three different wrong options."""
    options, seen = [], {answer}
    for w in wrong:
        if w not in seen:
            seen.add(w)
            options.append(w)
        if len(options) == 3:
            break
    if len(options) < 3:
        return None          # not enough different wrong options: make another question
    options.append(answer)
    random.shuffle(options)
    return options


def near(answer, spread=(1, 2, 3, 10), keep=lambda n: True):
    """Wrong number options close to the answer."""
    out = []
    for s in spread:
        for v in (answer + s, answer - s):
            if keep(v):
                out.append(num(v))
    random.shuffle(out)
    return out


def q(question, answer, options=None):
    return {"question": question, "answer": answer, "options": options}


def typed_or_choice(question, answer, wrong, chance=0.5):
    """Some questions are typed, some are multiple choice."""
    if random.random() < chance:
        options = choice(answer, wrong)
        if options:
            return q(question, answer, options)
    return q(question, answer)


# ---------------------------------------------------------------------
# Number
# ---------------------------------------------------------------------

def fractions_easy():
    kind = random.randrange(3)
    if kind == 0:
        d = random.choice([2, 3, 4, 5, 10])
        whole = d * random.randint(2, 10)
        ans = whole // d
        return typed_or_choice(f"What is 1/{d} of {whole}?", num(ans), near(ans))
    if kind == 1:
        d = random.choice([4, 5, 6, 7, 8, 9, 10])
        a, b = random.randint(1, d - 2), 1
        b = random.randint(1, d - 1 - a)
        ans = Fraction(a + b, d)
        wrong = [frac(Fraction(a + b, d + d)), f"{a + b}/{d + d}", frac(Fraction(a * b, d)),
                 frac(Fraction(a + b + 1, d)), frac(Fraction(max(a + b - 1, 1), d))]
        wrong = [w for w in wrong if Fraction(w) != ans]
        return q(f"{a}/{d} + {b}/{d} = ?  (simplest form)", frac(ans), choice(frac(ans), wrong))
    a, b = random.sample([Fraction(1, 2), Fraction(1, 3), Fraction(1, 4), Fraction(2, 3),
                          Fraction(3, 4), Fraction(1, 5), Fraction(2, 5), Fraction(3, 5)], 2)
    big = max(a, b)
    small = min(a, b)
    return q(f"Which is bigger: {frac(a)} or {frac(b)}?", frac(big),
             [frac(a), frac(b)] if random.random() < 0.5 else [frac(b), frac(a)])


def fractions_medium():
    kind = random.randrange(3)
    if kind == 0:
        d = random.choice([3, 4, 5, 6, 8])
        n = random.randint(2, d - 1)
        whole = d * random.randint(2, 12)
        ans = whole * n // d
        return typed_or_choice(f"What is {n}/{d} of {whole}?", num(ans), near(ans, (whole // d, 1, 2, 5)))
    if kind == 1:
        f = Fraction(random.randint(1, 5), random.choice([2, 3, 4, 5, 7]))
        if f >= 1 or f.denominator == 1:
            f = Fraction(1, f.denominator if f.denominator > 1 else 3)
        k = random.randint(2, 6)
        return q(f"Write {f.numerator * k}/{f.denominator * k} in its simplest form.", frac(f))
    d1, d2 = random.sample([2, 3, 4, 5, 6], 2)
    a, b = Fraction(1, d1), Fraction(random.randint(1, d2 - 1), d2)
    plus = random.random() < 0.6
    if not plus and a < b:
        a, b = b, a
    ans = a + b if plus else a - b
    sign = "+" if plus else MINUS
    wrong = [f"{a.numerator + b.numerator}/{a.denominator + b.denominator}",
             frac(ans + Fraction(1, ans.denominator)), frac(abs(ans - Fraction(1, ans.denominator * 2))),
             frac(a * b)]
    wrong = [w for w in wrong if Fraction(w) != ans and Fraction(w) > 0]
    return typed_or_choice(f"{frac(a)} {sign} {frac(b)} = ?  (simplest form)", frac(ans), wrong, 0.6)


def fractions_hard():
    kind = random.randrange(3)
    if kind == 0:
        a = Fraction(random.randint(1, 4), random.randint(2, 6))
        b = Fraction(random.randint(1, 4), random.randint(2, 6))
        ans = a * b
        return typed_or_choice(f"{frac(a)} × {frac(b)} = ?  (simplest form)", frac(ans),
                               [frac(a + b), frac(a / b), frac(ans * 2)], 0.5)
    if kind == 1:
        a = Fraction(random.randint(1, 4), random.randint(2, 6))
        b = Fraction(random.randint(1, 4), random.randint(2, 6))
        ans = a / b
        return typed_or_choice(f"{frac(a)} ÷ {frac(b)} = ?  (simplest form)", frac(ans),
                               [frac(a * b), frac(b / a), frac(ans + 1)], 0.5)
    whole = random.randint(1, 5)
    d = random.choice([2, 3, 4, 5, 6, 8])
    n = random.randint(1, d - 1)
    while gcd(n, d) != 1:
        n = random.randint(1, d - 1)
    ans = Fraction(whole * d + n, d)
    return typed_or_choice(f"Write {whole} {n}/{d} as an improper fraction.", frac(ans),
                           [f"{whole * n + d}/{d}", f"{whole + n}/{d}", f"{whole * d}/{n}"], 0.5)


def dec(text):
    return Decimal(text)


def decimals_easy():
    kind = random.randrange(3)
    if kind == 0:
        a, b = dec(random.randint(1, 50)) / 10, dec(random.randint(1, 50)) / 10
        ans = a + b
        return typed_or_choice(f"{num(a)} + {num(b)} = ?", num(ans), near(ans, (dec("0.1"), dec("1"), dec("0.2"))))
    if kind == 1:
        x = dec(random.randint(11, 199)) / 10
        ans = int(x.quantize(Decimal("1"), rounding="ROUND_HALF_UP"))
        return typed_or_choice(f"Round {num(x)} to the nearest whole number.", num(ans), near(ans, (1, 2)))
    a = dec(random.randint(1, 99)) / 100
    b = dec(random.randint(1, 9)) / 10
    if a == b:
        b += dec("0.1")
    return q(f"Which is bigger: {num(a)} or {num(b)}?", num(max(a, b)), [num(a), num(b)])


def decimals_medium():
    kind = random.randrange(4)
    if kind == 0:
        a = dec(random.randint(200, 900)) / 100
        b = dec(random.randint(10, 199)) / 100
        ans = a - b
        return typed_or_choice(f"{num(a)} {MINUS} {num(b)} = ?", num(ans), near(ans, (dec("0.1"), dec("1"), dec("0.01"))))
    if kind == 1:
        a = dec(random.randint(1, 9)) / 10
        k = random.randint(2, 9)
        ans = a * k
        return typed_or_choice(f"{num(a)} × {k} = ?", num(ans), [num(ans * 10), num(ans / 10), num(ans + a)])
    if kind == 2:
        a = dec(random.randint(11, 999)) / 10
        p = random.choice([10, 100])
        if random.random() < 0.5:
            return typed_or_choice(f"{num(a)} × {p} = ?", num(a * p), [num(a * p * 10), num(a * p / 100), num(a / p)])
        return typed_or_choice(f"{num(a)} ÷ {p} = ?", num(a / p), [num(a * p), num(a / p * 100), num(a / p / 10)])
    x = dec(random.randint(1000, 9999)) / 1000
    ans = x.quantize(Decimal("0.1"), rounding="ROUND_HALF_UP")
    return typed_or_choice(f"Round {num(x)} to 1 decimal place.", num(ans),
                           [num(ans + dec("0.1")), num(ans - dec("0.1")), num(x.quantize(Decimal("0.01"), rounding="ROUND_HALF_UP"))])


def decimals_hard():
    kind = random.randrange(3)
    if kind == 0:
        a, b = dec(random.randint(1, 9)) / 10, dec(random.randint(1, 9)) / 10
        ans = a * b
        return typed_or_choice(f"{num(a)} × {num(b)} = ?", num(ans), [num(ans * 10), num(ans * 100), num(a + b)], 0.6)
    if kind == 1:
        b = dec(random.choice([2, 4, 5])) / 10
        ans = random.randint(2, 30)
        a = b * ans
        return typed_or_choice(f"{num(a)} ÷ {num(b)} = ?", num(ans), [num(dec(ans) / 10), num(ans * 10), num(ans + 1)], 0.5)
    f = random.choice([Fraction(1, 2), Fraction(1, 4), Fraction(3, 4), Fraction(1, 5), Fraction(2, 5),
                       Fraction(3, 5), Fraction(4, 5), Fraction(1, 8), Fraction(3, 8), Fraction(7, 10),
                       Fraction(3, 20), Fraction(9, 25)])
    ans = num(f)
    return typed_or_choice(f"Write {frac(f)} as a decimal.", ans,
                           [f"{f.numerator}.{f.denominator}", num(Decimal(f.numerator) / 10),
                            num(Decimal(f.denominator) / 100)], 0.5)


def percentages_easy():
    p = random.choice([10, 20, 25, 50, 100])
    whole = random.choice([20, 40, 60, 80, 100, 120, 200, 300, 400])
    if random.random() < 0.25:
        f = random.choice([(1, 2, 50), (1, 4, 25), (3, 4, 75), (1, 10, 10), (1, 5, 20)])
        return typed_or_choice(f"Write {f[0]}/{f[1]} as a percentage.", num(f[2]), near(f[2], (5, 10, 15)), 0.6)
    ans = Fraction(p * whole, 100)
    return typed_or_choice(f"What is {p}% of {whole}?", num(ans), near(ans, (1, 5, 10, 20), lambda v: v > 0))


def percentages_medium():
    kind = random.randrange(3)
    if kind == 0:
        p = random.choice([5, 15, 30, 35, 40, 60, 75])
        whole = random.choice([20, 40, 60, 80, 120, 200, 240, 500])
        ans = Fraction(p * whole, 100)
        return typed_or_choice(f"What is {p}% of {whole}?", num(ans), near(ans, (1, 2, 5, 10), lambda v: v > 0))
    if kind == 1:
        p = random.choice([10, 20, 25, 50])
        whole = random.choice([40, 60, 80, 120, 200])
        up = random.random() < 0.5
        ans = whole * (100 + p) // 100 if up else whole * (100 - p) // 100
        word = "Increase" if up else "Decrease"
        return typed_or_choice(f"{word} {whole} by {p}%.", num(ans),
                               [num(whole * p // 100), num(whole * (100 - p) // 100 if up else whole * (100 + p) // 100),
                                num(ans + 10)])
    whole = random.choice([20, 40, 50, 80, 200])
    p = random.choice([10, 20, 25, 40, 50, 75])
    part = whole * p // 100
    return typed_or_choice(f"What percentage of {whole} is {part}?", num(p), near(p, (5, 10, 15)))


def percentages_hard():
    kind = random.randrange(3)
    if kind == 0:
        p = random.choice([12, 15, 8, 35, 6])
        whole = random.choice([50, 150, 250, 400, 600])
        ans = Fraction(whole * (100 - p), 100)
        return typed_or_choice(f"A ${whole} jacket is reduced by {p}%. What is the new price in $?", num(ans),
                               [num(Fraction(whole * p, 100)), num(whole - p), num(Fraction(whole * (100 + p), 100))])
    if kind == 1:
        old = random.choice([20, 40, 50, 80, 200])
        p = random.choice([10, 20, 25, 50, 75])
        up = random.random() < 0.5
        new = old * (100 + p) // 100 if up else old * (100 - p) // 100
        return typed_or_choice(f"A price changes from ${old} to ${new}. What is the percentage change? (Give a number; use {MINUS} for a decrease.)",
                               num(p if up else -p), [num(abs(new - old)), num(-p if up else p), num(p + 5)])
    p = random.choice([10, 20, 25, 50])
    original = random.choice([40, 60, 80, 120, 200])
    after = original * (100 + p) // 100
    return typed_or_choice(f"After a {p}% increase, a price is ${after}. What was it before, in $?", num(original),
                           [num(after * (100 - p) // 100), num(after - p), num(original + 10)])


def negatives_easy():
    kind = random.randrange(3)
    if kind == 0:
        a, b = -random.randint(1, 9), random.randint(1, 12)
        ans = a + b
        return typed_or_choice(f"{show(a)} + {b} = ?", num(ans), near(ans, (1, 2), ) + [num(-ans)])
    if kind == 1:
        a, b = random.randint(1, 9), random.randint(10, 18)
        ans = a - b
        return typed_or_choice(f"{a} {MINUS} {b} = ?", num(ans), [num(-ans), num(ans + 1), num(ans - 1)])
    nums = random.sample(range(-12, 10), 4)
    return q(f"Which number is the smallest?", show(min(nums)), [show(n) for n in nums])


def negatives_medium():
    kind = random.randrange(4)
    a, b = random.randint(2, 9), random.randint(2, 9)
    if kind == 0:
        ans = -a * b
        return typed_or_choice(f"{show(-a)} × {b} = ?", num(ans), [num(-ans), num(-a + b), num(ans - a)])
    if kind == 1:
        ans = a
        return typed_or_choice(f"{show(-a * b)} ÷ {show(-b)} = ?", num(ans), [num(-ans), num(a * b), num(-b)])
    if kind == 2:
        ans = -a - b
        return typed_or_choice(f"{show(-a)} + ({show(-b)}) = ?", num(ans), [num(-ans), num(b - a), num(a - b)])
    ans = a + b
    return typed_or_choice(f"{a} {MINUS} ({show(-b)}) = ?", num(ans), [num(a - b), num(-ans), num(-a + b)])


def negatives_hard():
    kind = random.randrange(4)
    if kind == 0:
        b = random.choice([2, 3, 4, 5])
        e = random.choice([2, 3])
        ans = (-b) ** e
        return typed_or_choice(f"({show(-b)}){sup(e)} = ?", num(ans), [num(-ans), num(-b * e), num(b * e)], 0.6)
    if kind == 1:
        a, b, c = (random.randint(2, 5) for _ in range(3))
        ans = -a * -b * -c
        return typed_or_choice(f"{show(-a)} × {show(-b)} × {show(-c)} = ?", num(ans), [num(-ans), num(-a - b - c), num(a * b - c)])
    if kind == 2:
        a, b, c = random.randint(2, 6), random.randint(2, 6), random.randint(1, 12)
        ans = -a + c
        return typed_or_choice(f"({show(-a * b)} ÷ {b}) + {c} = ?", num(ans), [num(a + c), num(-a - c), num(ans + b)])
    a, b = random.randint(-15, -5), random.randint(-9, -1)
    ans = a - b
    return typed_or_choice(f"{show(a)} {MINUS} ({show(b)}) = ?", num(ans), [num(a + b), num(-ans), num(b - a + 1)])


def order_easy():
    a, b, c = random.randint(2, 9), random.randint(2, 6), random.randint(2, 6)
    kind = random.randrange(3)
    if kind == 0:
        ans = a + b * c
        return typed_or_choice(f"{a} + {b} × {c} = ?", num(ans), [num((a + b) * c), num(ans + 1), num(a * b + c)])
    if kind == 1:
        ans = (a + b) * c
        return typed_or_choice(f"({a} + {b}) × {c} = ?", num(ans), [num(a + b * c), num(ans - c), num(a * b * c)])
    d = b * c                 # d ÷ c is a whole number
    big = a * 4 + d
    ans = big - d // c
    return typed_or_choice(f"{big} {MINUS} {d} ÷ {c} = ?", num(ans), [num(big - d), num(ans + c), num(ans - 1)])


def order_medium():
    kind = random.randrange(3)
    if kind == 0:
        b, c = random.randint(1, 5), random.randint(1, 5)
        s = b + c
        a = s * random.randint(2, 6)
        k = random.randint(2, 4)
        ans = a // s * k
        return typed_or_choice(f"{a} ÷ ({b} + {c}) × {k} = ?", num(ans), [num(a // (s * k)) if a % (s * k) == 0 else num(ans + k),
                                                                       num(a // b + c * k if a % b == 0 else ans + 2), num(ans - 1)])
    if kind == 1:
        a, b, c = random.randint(1, 9), random.randint(2, 5), random.randint(2, 4)
        ans = a + b ** 2 * c
        return typed_or_choice(f"{a} + {b}² × {c} = ?", num(ans), [num((a + b) ** 2 * c), num(a + (b * c) ** 2), num(a + b * 2 * c)])
    a, b, c, d = random.randint(2, 6), random.randint(2, 6), random.randint(2, 9), random.randint(1, 9)
    ans = a * b - c + d
    return typed_or_choice(f"{a} × {b} {MINUS} {c} + {d} = ?", num(ans), [num(a * b - (c + d)), num(a * (b - c) + d), num(ans + 2)])


def order_hard():
    kind = random.randrange(3)
    if kind == 0:
        a, b = random.randint(1, 4), random.randint(1, 3)
        s = (a + b) ** 2
        k = random.choice([2, 3, 6])
        m = k * random.randint(1, 3)
        ans = m * s // k
        return typed_or_choice(f"{m} × ({a} + {b})² ÷ {k} = ?", num(ans), [num(m * (a * a + b * b) // k if (m * (a * a + b * b)) % k == 0 else ans + 1),
                                                                       num(ans * 2), num(ans - m)])
    if kind == 1:
        a, b, c = random.randint(10, 30), random.randint(2, 5), random.randint(2, 5)
        ans = a - (b * c - c)
        return typed_or_choice(f"{a} {MINUS} ({b} × {c} {MINUS} {c}) = ?", num(ans), [num(a - b * c - c), num(ans + c), num(a - b * (c - c))])
    a, b, c = random.randint(2, 5), random.randint(2, 4), random.randint(2, 9)
    ans = (a ** 2 - b) * c
    return typed_or_choice(f"({a}² {MINUS} {b}) × {c} = ?", num(ans), [num(a ** 2 - b * c), num((a * 2 - b) * c), num(ans + c)])


def powers_easy():
    kind = random.randrange(3)
    if kind == 0:
        b = random.randint(2, 12)
        return typed_or_choice(f"{b}² = ?", num(b * b), [num(b * 2), num(b * b + b), num((b + 1) ** 2)])
    if kind == 1:
        b = random.randint(2, 12)
        return typed_or_choice(f"√{b * b} = ?", num(b), [num(b * b // 2), num(b + 1), num(b - 1)])
    b = random.randint(2, 5)
    return typed_or_choice(f"{b}³ = ?", num(b ** 3), [num(b * 3), num(b ** 2), num(b ** 3 + b)])


def powers_medium():
    kind = random.randrange(3)
    if kind == 0:
        b, e = random.choice([(2, 4), (2, 5), (2, 6), (2, 7), (3, 3), (3, 4), (3, 5), (4, 3), (6, 3),
                              (7, 3), (10, 3), (10, 4), (5, 3), (5, 4)])
        return typed_or_choice(f"{b}{sup(e)} = ?", num(b ** e), [num(b * e), num(b ** (e - 1)), num(e ** b)])
    if kind == 1:
        b = random.randint(2, 6)
        return typed_or_choice(f"∛{b ** 3} = ?  (cube root)", num(b), [num(b ** 3 // 3), num(b + 1), num(b * b)])
    b = random.randint(11, 20)
    return typed_or_choice(f"√{b * b} = ?", num(b), [num(b + 1), num(b - 1), num(b * 2)])


def powers_hard():
    kind = random.randrange(4)
    b = random.choice([2, 3, 5, 7, "x", "a"])
    m, n = random.randint(2, 7), random.randint(2, 6)
    if kind == 0:
        return typed_or_choice(f"{b}{sup(m)} × {b}{sup(n)} = {b} to the power of what?", num(m + n), [num(m * n), num(m - n), num(m + n + 1)])
    if kind == 1:
        m = n + random.randint(1, 6)
        return typed_or_choice(f"{b}{sup(m)} ÷ {b}{sup(n)} = {b} to the power of what?", num(m - n), [num(m + n), num(m // n), num(m - n + 1)])
    if kind == 2:
        return typed_or_choice(f"({b}{sup(m)}){sup(n)} = {b} to the power of what?", num(m * n), [num(m + n), num(m ** n), num(m * n - 1)])
    x = random.choice([2, 4, 5, 10])
    if random.random() < 0.5:
        return q(f"{x}⁰ = ?", "1", choice("1", ["0", str(x), "10" if x != 10 else "100"]))
    return typed_or_choice(f"{x}⁻¹ = ?  (as a decimal)", num(Fraction(1, x)), [num(-x), num(x), "0"])


# ---------------------------------------------------------------------
# Algebra
# ---------------------------------------------------------------------

def seq_text(terms):
    return ", ".join(show(t) for t in terms)


def sequences_easy():
    start, step = random.randint(1, 20), random.choice([2, 3, 4, 5, 10, -2, -3, -5])
    if step < 0:
        start += 30
    terms = [start + step * i for i in range(4)]
    ans = start + step * 4
    return typed_or_choice(f"What comes next? {seq_text(terms)}, …", num(ans), [num(ans + step), num(ans - 1), num(ans + 1)])


def sequences_medium():
    kind = random.randrange(3)
    if kind == 0:
        a, b, n = random.randint(2, 6), random.randint(-5, 9), random.randint(4, 12)
        rule = f"{a}n + {b}" if b >= 0 else f"{a}n {MINUS} {-b}"
        ans = a * n + b
        return typed_or_choice(f"The nth term is {rule}. What is term number {n}?", num(ans),
                               [num(a * (n + 1) + b), num(a + n + b), num(ans + a)])
    if kind == 1:
        start, r = random.randint(1, 5), random.choice([2, 3])
        terms = [start * r ** i for i in range(4)]
        ans = start * r ** 4
        return typed_or_choice(f"What comes next? {seq_text(terms)}, …", num(ans), [num(terms[-1] + (terms[-1] - terms[-2])), num(ans * r), num(ans - r)])
    k = random.randint(1, 5)
    terms = [(k + i) ** 2 for i in range(4)]
    ans = (k + 4) ** 2
    return typed_or_choice(f"What comes next? {seq_text(terms)}, …", num(ans), [num(terms[-1] + (terms[-1] - terms[-2])), num(ans + 1), num(ans - 2)])


def sequences_hard():
    kind = random.randrange(3)
    if kind == 0:
        a, b = random.randint(2, 7), random.randint(-6, 8)
        terms = [a * n + b for n in range(1, 5)]

        def rule(x, y):
            if y == 0:
                return f"{x}n"
            return f"{x}n + {y}" if y > 0 else f"{x}n {MINUS} {-y}"
        ans = rule(a, b)
        return q(f"What is the nth term of {seq_text(terms)}, …?", ans,
                 choice(ans, [rule(a, terms[0]), rule(b if b > 1 else a + 1, a), rule(a + 1, b - 1), rule(a, b + a)]))
    if kind == 1:
        a, b = random.randint(1, 5), random.randint(1, 5)
        terms = [a, b]
        for _ in range(4):
            terms.append(terms[-1] + terms[-2])
        ans = terms[-1] + terms[-2]
        return typed_or_choice(f"Each term is the sum of the two before it. What comes next? {seq_text(terms)}, …",
                               num(ans), [num(terms[-1] * 2), num(ans + 1), num(terms[-1] + 1)])
    a, b, n = random.randint(2, 9), random.randint(-9, 9), random.choice([10, 20, 50, 100])
    rule = f"{a}n" if b == 0 else (f"{a}n + {b}" if b > 0 else f"{a}n {MINUS} {-b}")
    ans = a * n + b
    return typed_or_choice(f"The nth term is {rule}. What is the {n}th term?", num(ans), [num(a * n), num(a + n + b), num(ans + a)])


def ineq(x, sign, value):
    return f"x {sign} {show(value)}"


def inequalities_easy():
    kind = random.randrange(3)
    if kind == 0:
        a, b = random.sample(range(-10, 20), 2)
        ans = "<" if a < b else ">"
        return q(f"Which symbol goes in the gap?  {show(a)} ? {show(b)}", ans, choice(ans, ["<", ">", "="]))
    if kind == 1:
        k = random.randint(2, 12)
        sign = random.choice([">", "<"])
        good = k + random.randint(1, 4) if sign == ">" else k - random.randint(1, 4)
        bad = [k, k - 2, k - 3, k - 1] if sign == ">" else [k, k + 1, k + 2, k + 3]
        return q(f"Which value of x makes x {sign} {k} true?", num(good), choice(num(good), [num(v) for v in bad]))
    k = random.randint(3, 9)
    return typed_or_choice(f"x is a whole number and 0 ≤ x < {k}. How many values can x be?", num(k), [num(k - 1), num(k + 1), num(k - 2)])


def inequalities_medium():
    kind = random.randrange(2)
    if kind == 0:
        a, b = random.randint(1, 12), random.randint(1, 20)
        sign = random.choice([">", "<", "≥", "≤"])
        flip = {">": "<", "<": ">", "≥": "≤", "≤": "≥"}
        ans = ineq("x", sign, b - a)
        return q(f"Solve: x + {a} {sign} {b + 0}", ans,
                 choice(ans, [ineq("x", flip[sign], b - a), ineq("x", sign, b + a), ineq("x", sign, a - b)]))
    a, x = random.randint(2, 6), random.randint(-4, 9)
    sign = random.choice([">", "<", "≥", "≤"])
    flip = {">": "<", "<": ">", "≥": "≤", "≤": "≥"}
    ans = ineq("x", sign, x)
    return q(f"Solve: {a}x {sign} {show(a * x)}", ans,
             choice(ans, [ineq("x", flip[sign], x), ineq("x", sign, a * x - a), ineq("x", sign, a * x)]))


def inequalities_hard():
    kind = random.randrange(4)
    flip = {">": "<", "<": ">", "≥": "≤", "≤": "≥"}
    sign = random.choice([">", "<", "≥", "≤"])
    if kind == 0:
        a, x, b = random.randint(2, 5), random.randint(-3, 8), random.randint(1, 9)
        ans = ineq("x", sign, x)
        return q(f"Solve: {a}x {MINUS} {b} {sign} {show(a * x - b)}", ans,
                 choice(ans, [ineq("x", flip[sign], x), ineq("x", sign, x - b), ineq("x", sign, a * x)]))
    if kind == 1:
        a, x = random.randint(2, 5), random.randint(-5, 5)
        ans = ineq("x", flip[sign], x)
        return q(f"Solve: {show(-a)}x {sign} {show(-a * x)}  (careful with the sign!)", ans,
                 choice(ans, [ineq("x", sign, x), ineq("x", flip[sign], -x), ineq("x", sign, -x)]))
    if kind == 2:
        lo, hi = random.randint(-5, 2), random.randint(3, 8)
        ans = hi - lo
        return typed_or_choice(f"How many whole numbers x make {show(lo)} < x ≤ {hi} true?", num(ans), [num(ans + 1), num(ans - 1), num(hi + lo)])
    a, b = random.randint(2, 6), random.randint(1, 9)
    top = random.randint(10, 40)
    ans = (top - b - 1) // a
    return typed_or_choice(f"What is the biggest whole number x with {a}x + {b} < {top}?", num(ans), [num(ans + 1), num(ans - 1), num((top - b) // a + 1)])


def ratio_text(a, b, c=None):
    return f"{a}:{b}" if c is None else f"{a}:{b}:{c}"


def ratio_easy():
    kind = random.randrange(2)
    if kind == 0:
        a, b = random.sample(range(1, 6), 2)
        while gcd(a, b) != 1:
            a, b = random.sample(range(1, 6), 2)
        k = random.randint(2, 6)
        ans = ratio_text(a, b)
        return q(f"Simplify the ratio {a * k}:{b * k}", ans, choice(ans, [ratio_text(b, a), ratio_text(a * k // 2 if k % 2 == 0 else a + 1, b * k // 2 if k % 2 == 0 else b + 1), ratio_text(a, b + 1)]))
    r, b = random.sample([1, 2, 3, 4, 5], 2)
    k = random.randint(2, 5)
    return typed_or_choice(f"For every {r} red beads there are {b} blue beads. If there are {r * k} red beads, how many blue beads are there?",
                           num(b * k), [num(b + k), num(r * k + b), num(b * k + b)])


def ratio_medium():
    kind = random.randrange(3)
    if kind == 0:
        a, b = random.randint(1, 5), random.randint(1, 5)
        while a == b:
            b = random.randint(1, 5)
        k = random.randint(2, 10)
        total = (a + b) * k
        return typed_or_choice(f"Share ${total} in the ratio {a}:{b}. How much is the bigger share, in $?",
                               num(max(a, b) * k), [num(min(a, b) * k), num(total // 2), num(max(a, b) * k + k)])
    if kind == 1:
        a, b = random.sample([2, 3, 4, 5, 6, 7], 2)
        while gcd(a, b) != 1:
            a, b = random.sample([2, 3, 4, 5, 6, 7], 2)
        k = random.randint(2, 6)
        return q(f"Write {a * k}:{b * k} in its simplest form.", ratio_text(a, b))
    people, flour = random.choice([(4, 200), (2, 150), (6, 300), (4, 500), (3, 120)])
    want = people * random.choice([2, 3]) if random.random() < 0.5 else people // 2 if people % 2 == 0 else people * 2
    ans = Fraction(flour * want, people)
    return typed_or_choice(f"A recipe for {people} people uses {flour} g of flour. How many grams for {want} {'person' if want == 1 else 'people'}?",
                           num(ans), [num(flour + want), num(ans * 2), num(flour * want)])


def ratio_hard():
    kind = random.randrange(3)
    if kind == 0:
        a, b, c = random.randint(1, 4), random.randint(1, 4), random.randint(1, 4)
        k = random.randint(2, 8)
        total = (a + b + c) * k
        return typed_or_choice(f"Share {total} sweets in the ratio {ratio_text(a, b, c)}. How many in the first share?",
                               num(a * k), [num(b * k), num(total // 3), num(a * k + 1)])
    if kind == 1:
        n, cost = random.choice([(5, 3), (4, 6), (3, 2.4), (8, 12), (6, 4.5)])
        want = random.randint(2, 12)
        while want == n:
            want = random.randint(2, 12)
        ans = Decimal(str(cost)) / n * want
        return typed_or_choice(f"{n} pens cost ${Decimal(str(cost)):.2f}. How much do {want} pens cost, in $?",
                               num(ans), [num(Decimal(str(cost)) * want), num(Decimal(str(cost)) + want - n), num(ans + 1)])
    workers, days = random.choice([(4, 6), (3, 8), (6, 4), (2, 12), (5, 6)])
    new_workers = random.choice([w for w in (1, 2, 3, 4, 6, 8, 12) if (workers * days) % w == 0 and w != workers])
    ans = workers * days // new_workers
    return typed_or_choice(f"{workers} builders take {days} days to build a wall. How many days would {new_workers} builders take, working at the same speed?",
                           num(ans), [num(days * new_workers // workers) if (days * new_workers) % workers == 0 else num(ans + 2),
                                      num(days), num(ans + 1)])


# ---------------------------------------------------------------------
# Geometry
# ---------------------------------------------------------------------

def angles_easy():
    kind = random.randrange(4)
    if kind == 0:
        a = random.randint(20, 160)
        return typed_or_choice(f"Two angles on a straight line add up to 180°. One is {a}°. What is the other?",
                               num(180 - a), [num(360 - a), num(90 - a) if a < 90 else num(a - 90), num(180 - a + 10)])
    if kind == 1:
        a = random.randint(10, 80)
        return typed_or_choice(f"Two angles make a right angle (90°). One is {a}°. What is the other?",
                               num(90 - a), [num(180 - a), num(90 - a + 10), num(a)])
    if kind == 2:
        a = random.randint(5, 355)
        while a in (90, 180, 270):
            a = random.randint(5, 355)
        kind = "acute" if a < 90 else "obtuse" if a < 180 else "reflex"
        return q(f"What type of angle is {a}°?", kind, choice(kind, ["acute", "obtuse", "reflex", "right"]))
    a = random.randint(30, 300)
    return typed_or_choice(f"Angles around a point add up to 360°. One angle is {a}°, and there is one other. What is it?",
                           num(360 - a), [num(180 - a) if a < 180 else num(a - 180), num(360 - a + 10), num(a)])


def angles_medium():
    kind = random.randrange(3)
    if kind == 0:
        a, b = random.randint(20, 90), random.randint(20, 70)
        return typed_or_choice(f"A triangle has angles of {a}° and {b}°. What is the third angle?",
                               num(180 - a - b), [num(360 - a - b), num(180 - a), num(180 - a - b + 10)])
    if kind == 1:
        top = random.randrange(20, 140, 2)
        return typed_or_choice(f"An isosceles triangle has a top angle of {top}°. What is each of the other two angles?",
                               num((180 - top) // 2), [num(180 - top), num(top), num((360 - top) // 2)])
    a, b, c = random.randint(40, 120), random.randint(40, 100), random.randint(30, 90)
    return typed_or_choice(f"Four angles meet at a point. Three are {a}°, {b}° and {c}°. What is the fourth?",
                           num(360 - a - b - c), [num(180 - a - b - c) if a + b + c < 180 else num(360 - a - b), num(360 - a - b - c + 10), num(a)])


def angles_hard():
    n = random.choice([5, 6, 8, 9, 10, 12])
    names = {5: "pentagon", 6: "hexagon", 8: "octagon", 9: "nonagon", 10: "decagon", 12: "dodecagon"}
    kind = random.randrange(4)
    if kind == 0:
        ans = (n - 2) * 180
        return typed_or_choice(f"What do the interior angles of a {names[n]} ({n} sides) add up to?",
                               num(ans), [num(n * 180), num((n - 1) * 180), num(360)])
    if kind == 1:
        ans = (n - 2) * 180 // n
        return typed_or_choice(f"What is each interior angle of a regular {names[n]} ({n} sides)?",
                               num(ans), [num(360 // n), num(180 - ans + 10), num(ans + 10)])
    if kind == 2:
        ans = 360 // n
        return typed_or_choice(f"What is each exterior angle of a regular {names[n]} ({n} sides)?",
                               num(ans), [num((n - 2) * 180 // n), num(180 // n if 180 % n == 0 else ans + 5), num(ans + 10)])
    a, b, c = random.randint(60, 120), random.randint(60, 110), random.randint(50, 100)
    return typed_or_choice(f"A quadrilateral has angles of {a}°, {b}° and {c}°. What is the fourth angle?",
                           num(360 - a - b - c), [num(180 - (a + b + c) % 180), num(360 - a - b), num(360 - a - b - c + 10)])


def area_easy():
    kind = random.randrange(3)
    w, h = random.randint(2, 12), random.randint(2, 12)
    if kind == 0:
        return typed_or_choice(f"A rectangle is {w} cm by {h} cm. What is its area, in cm²?", num(w * h), [num(2 * (w + h)), num(w + h), num(w * h + w)])
    if kind == 1:
        return typed_or_choice(f"A rectangle is {w} cm by {h} cm. What is its perimeter, in cm?", num(2 * (w + h)), [num(w * h), num(w + h), num(2 * w + h)])
    s = random.randint(2, 12)
    if random.random() < 0.5:
        return typed_or_choice(f"A square has sides of {s} m. What is its area, in m²?", num(s * s), [num(4 * s), num(2 * s), num(s * s + s)])
    return typed_or_choice(f"A square has sides of {s} m. What is its perimeter, in m?", num(4 * s), [num(s * s), num(2 * s), num(4 * s + 4)])


def area_medium():
    kind = random.randrange(3)
    if kind == 0:
        b, h = random.randrange(2, 21, 2), random.randint(3, 15)
        return typed_or_choice(f"A triangle has a base of {b} cm and a height of {h} cm. What is its area, in cm²?",
                               num(b * h // 2), [num(b * h), num(b + h), num(b * h // 2 + h)])
    if kind == 1:
        b, h = random.randint(3, 15), random.randint(2, 12)
        return typed_or_choice(f"A parallelogram has a base of {b} cm and a height of {h} cm. What is its area, in cm²?",
                               num(b * h), [num(b * h // 2) if b * h % 2 == 0 else num(b * h + 1), num(2 * (b + h)), num(b + h)])
    w, h = random.randint(3, 12), random.randint(3, 12)
    return typed_or_choice(f"A rectangle has an area of {w * h} cm² and a width of {w} cm. How long is it, in cm?",
                           num(h), [num(w * h - w), num(h + 1), num(w)] if w != h else [num(h + 1), num(h - 1), num(w * 2)])


def area_hard():
    kind = random.randrange(3)
    pi = Decimal("3.14")
    if kind == 0:
        r = random.randint(1, 10)
        ans = pi * r * r
        return typed_or_choice(f"A circle has a radius of {r} cm. Using π = 3.14, what is its area, in cm²?",
                               num(ans), [num(2 * pi * r), num(pi * 2 * r * 2 * r), num(pi * r)])
    if kind == 1:
        d = random.randint(2, 20)
        ans = pi * d
        return typed_or_choice(f"A circle has a diameter of {d} cm. Using π = 3.14, what is its circumference, in cm?",
                               num(ans), [num(pi * d * 2), num(pi * (Decimal(d) / 2) ** 2), num(ans + 1)])
    a, b = random.sample(range(2, 15), 2)
    h = random.randrange(2, 13, 2)
    ans = (a + b) * h // 2
    return typed_or_choice(f"A trapezium has parallel sides of {a} cm and {b} cm, and a height of {h} cm. What is its area, in cm²?",
                           num(ans), [num((a + b) * h), num(a * b * h // 2), num(a + b + h)])


def volume_easy():
    kind = random.randrange(2)
    if kind == 0:
        l, w, h = random.randint(2, 8), random.randint(2, 6), random.randint(2, 6)
        return typed_or_choice(f"A cuboid is {l} cm long, {w} cm wide and {h} cm tall. What is its volume, in cm³?",
                               num(l * w * h), [num(l + w + h), num(l * w), num(2 * (l * w + l * h + w * h))])
    s = random.randint(2, 10)
    return typed_or_choice(f"A cube has edges of {s} cm. What is its volume, in cm³?", num(s ** 3), [num(s * s), num(6 * s * s), num(s * 3)])


def volume_medium():
    kind = random.randrange(3)
    if kind == 0:
        s = random.randint(2, 10)
        return typed_or_choice(f"A cube has edges of {s} cm. What is its surface area, in cm²?", num(6 * s * s), [num(s ** 3), num(4 * s * s), num(6 * s)])
    if kind == 1:
        l, w, h = random.randint(2, 8), random.randint(2, 6), random.randint(2, 6)
        ans = 2 * (l * w + l * h + w * h)
        return typed_or_choice(f"A cuboid is {l} cm by {w} cm by {h} cm. What is its surface area, in cm²?",
                               num(ans), [num(l * w * h), num(l * w + l * h + w * h), num(ans + 2 * l)])
    l, w, h = random.randint(2, 10), random.randint(2, 6), random.randint(2, 8)
    return typed_or_choice(f"A cuboid has a volume of {l * w * h} cm³. It is {l} cm long and {w} cm wide. How tall is it, in cm?",
                           num(h), [num(h + 1), num(l * w * h - l * w), num(h * 2)])


def volume_hard():
    kind = random.randrange(3)
    pi = Decimal("3.14")
    if kind == 0:
        r, h = random.randint(1, 6), random.randint(2, 10)
        ans = pi * r * r * h
        return typed_or_choice(f"A cylinder has a radius of {r} cm and a height of {h} cm. Using π = 3.14, what is its volume, in cm³?",
                               num(ans), [num(2 * pi * r * h), num(pi * r * h), num(pi * (2 * r) ** 2 * h)])
    if kind == 1:
        b, th, l = random.randrange(2, 13, 2), random.randint(2, 10), random.randint(3, 12)
        ans = b * th // 2 * l
        return typed_or_choice(f"A triangular prism has a triangle face with base {b} cm and height {th} cm. The prism is {l} cm long. What is its volume, in cm³?",
                               num(ans), [num(b * th * l), num(b * th // 2 + l), num(ans + l)])
    s = random.randint(2, 9)
    return typed_or_choice(f"A cube has a surface area of {6 * s * s} cm². What is its volume, in cm³?",
                           num(s ** 3), [num(s * s), num(6 * s * s // 6 * 6), num((s + 1) ** 3)])


def point(x, y):
    return f"({show(x)}, {show(y)})"


def coordinates_easy():
    kind = random.randrange(3)
    x, y = random.randint(1, 9), random.randint(1, 9)
    while x == y:
        y = random.randint(1, 9)
    if kind == 0:
        ans = point(x, y)
        return q(f"Start at (0, 0). Go {x} right and {y} up. Where are you?", ans, choice(ans, [point(y, x), point(x, -y), point(-x, y)]))
    if kind == 1:
        if random.random() < 0.5:
            return typed_or_choice(f"What is the x-coordinate of the point {point(x, y)}?", num(x), [num(y), num(x + y), num(-x)])
        return typed_or_choice(f"What is the y-coordinate of the point {point(x, y)}?", num(y), [num(x), num(x + y), num(-y)])
    sx, sy = random.choice([1, -1]), random.choice([1, -1])
    quadrant = {(1, 1): "First", (-1, 1): "Second", (-1, -1): "Third", (1, -1): "Fourth"}[(sx, sy)]
    return q(f"Which quadrant is the point {point(sx * x, sy * y)} in?", quadrant, choice(quadrant, ["First", "Second", "Third", "Fourth"]))


def coordinates_medium():
    kind = random.randrange(3)
    if kind == 0:
        x1, y1 = random.randint(-6, 6), random.randint(-6, 6)
        x2, y2 = x1 + 2 * random.randint(1, 4), y1 + 2 * random.randint(-3, 4)
        ans = point((x1 + x2) // 2, (y1 + y2) // 2)
        return q(f"What is the midpoint of {point(x1, y1)} and {point(x2, y2)}?", ans,
                 choice(ans, [point(x2 - x1, y2 - y1), point(x1 + x2, y1 + y2), point((y1 + y2) // 2, (x1 + x2) // 2)]))
    if kind == 1:
        x, y = random.randint(1, 9), random.randint(1, 9)
        y = -y if random.random() < 0.5 else y
        if random.random() < 0.5:
            ans = point(x, -y)
            return q(f"Reflect {point(x, y)} in the x-axis. Where does it go?", ans, choice(ans, [point(-x, y), point(-x, -y), point(y, x)]))
        ans = point(-x, y)
        return q(f"Reflect {point(x, y)} in the y-axis. Where does it go?", ans, choice(ans, [point(x, -y), point(-x, -y), point(y, x)]))
    y = random.randint(-5, 5)
    x1, x2 = random.randint(-8, 0), random.randint(1, 9)
    return typed_or_choice(f"How far apart are {point(x1, y)} and {point(x2, y)}?", num(x2 - x1), [num(x2 + x1), num(x2 - x1 + 1), num(abs(x1))])


def coordinates_hard():
    kind = random.randrange(3)
    if kind == 0:
        a, b, c = random.choice([(3, 4, 5), (6, 8, 10), (5, 12, 13), (8, 15, 17), (9, 12, 15)])
        x1, y1 = random.randint(-3, 3), random.randint(-3, 3)
        ans = c
        return typed_or_choice(f"How far apart are {point(x1, y1)} and {point(x1 + a, y1 + b)}? (Use Pythagoras.)",
                               num(ans), [num(a + b), num(a * b), num(c + 1)])
    if kind == 1:
        m = random.choice([-3, -2, -1, 1, 2, 3, 4])
        x1, y1 = random.randint(-4, 4), random.randint(-4, 4)
        dx = random.randint(1, 4)
        x2, y2 = x1 + dx, y1 + m * dx
        return typed_or_choice(f"What is the gradient of the line through {point(x1, y1)} and {point(x2, y2)}?",
                               num(m), [num(-m), num(Fraction(dx, m * dx)) if abs(m) > 1 else num(m * 2), num(m + 1)])
    x, y = random.randint(-5, 5), random.randint(-5, 5)
    dx, dy = random.randint(-6, 6), random.randint(-6, 6)
    ans = point(x + dx, y + dy)
    return q(f"Move {point(x, y)} {abs(dx)} {'right' if dx >= 0 else 'left'} and {abs(dy)} {'up' if dy >= 0 else 'down'}. Where does it end up?",
             ans, choice(ans, [point(x - dx, y - dy), point(x + dy, y + dx), point(x + dx, y - dy)]))


# ---------------------------------------------------------------------
# Statistics
# ---------------------------------------------------------------------

def nums_text(values):
    return ", ".join(show(v) for v in values)


def averages_easy():
    kind = random.randrange(4)
    if kind == 0:
        mean = random.randint(3, 15)
        a, b = random.randint(1, mean + 4), random.randint(1, mean + 4)
        c = 3 * mean - a - b
        if c < 0:
            a, b, c = mean, mean, mean
        values = [a, b, c]
        return typed_or_choice(f"What is the mean of {nums_text(values)}?", num(mean), [num(sum(values)), num(sorted(values)[1]), num(mean + 1)])
    if kind == 1:
        m = random.randint(1, 12)
        others = random.sample([v for v in range(1, 15) if v != m], 4)
        values = others + [m, m, m]
        random.shuffle(values)
        return typed_or_choice(f"What is the mode of {nums_text(values)}?", num(m), [num(max(values)), num(min(values)), num(len(values))])
    if kind == 2:
        values = random.sample(range(1, 40), 5)
        return typed_or_choice(f"What is the range of {nums_text(values)}?", num(max(values) - min(values)),
                               [num(max(values)), num(sorted(values)[2]), num(max(values) - min(values) + 1)])
    values = random.sample(range(1, 30), 5)
    return typed_or_choice(f"What is the median of {nums_text(values)}?", num(sorted(values)[2]),
                           [num(values[2]), num(Fraction(sum(values), 5)), num(max(values))])


def averages_medium():
    kind = random.randrange(3)
    if kind == 0:
        values = random.sample(range(1, 40), 6)
        s = sorted(values)
        ans = Fraction(s[2] + s[3], 2)
        return typed_or_choice(f"What is the median of {nums_text(values)}?", num(ans), [num(s[2]), num(s[3]), num(Fraction(sum(values), 6))])
    if kind == 1:
        mean = random.randint(4, 20)
        values = [mean + d for d in random.sample(range(-4, 5), 4)]
        values.append(5 * mean - sum(values))
        random.shuffle(values)
        return typed_or_choice(f"What is the mean of {nums_text(values)}?", num(mean), [num(sum(values)), num(sorted(values)[2]), num(mean + 2)])
    mean = random.randint(5, 15)
    known = [random.randint(1, 2 * mean) for _ in range(3)]
    missing = 4 * mean - sum(known)
    if missing < 0:
        known = [mean, mean, mean]
        missing = mean
    return typed_or_choice(f"The mean of four numbers is {mean}. Three of them are {nums_text(known)}. What is the fourth?",
                           num(missing), [num(mean), num(4 * mean), num(missing + 1)])


def averages_hard():
    kind = random.randrange(3)
    if kind == 0:
        scores = [1, 2, 3, 4]
        while True:           # pick counts until the mean is a tidy decimal
            counts = [random.randint(1, 6) for _ in range(4)]
            total = sum(c * s for c, s in zip(counts, scores))
            n = sum(counts)
            ans = Fraction(total, n)
            if ans.denominator in (1, 2, 4, 5, 10):
                break
        table = ", ".join(f"{c} people scored {s}" for c, s in zip(counts, scores))
        return typed_or_choice(f"{table}. What is the mean score?", num(ans), [num(Fraction(sum(scores), 4)), num(total), num(ans + 1)])
    if kind == 1:
        while True:
            n1, m1, n2, m2 = random.randint(2, 8), random.randint(40, 90), random.randint(2, 8), random.randint(40, 90)
            ans = Fraction(n1 * m1 + n2 * m2, n1 + n2)
            if ans.denominator in (1, 2, 4, 5, 10) and n1 != n2:
                break
        return typed_or_choice(f"{n1} students in class A have a mean test score of {m1}. {n2} students in class B have a mean of {m2}. "
                               f"What is the mean score of all {n1 + n2} students?",
                               num(ans), [num(Fraction(m1 + m2, 2)), num(m1 + m2), num(ans + 2)])
    values = sorted(random.sample(range(1, 30), 5))
    new = random.randint(31, 60)          # bigger than all of them
    ans = Fraction(values[2] + values[3], 2)
    return typed_or_choice(f"The numbers {nums_text(values)} get a new number added: {new}. What is the new median?",
                           num(ans), [num(values[2]), num(values[3]), num(ans + 1)])


def probability_easy():
    kind = random.randrange(4)
    if kind == 0:
        ans = "1/2"
        return q("You flip a fair coin. What is the probability of getting heads?", ans, choice(ans, ["1/4", "1/3", "1", "2/1"]))
    if kind == 1:
        n = random.randint(1, 6)
        ans = "1/6"
        return q(f"You roll a fair dice (1 to 6). What is the probability of rolling a {n}?", ans, choice(ans, ["1/2", f"{n}/6" if n != 1 else "1/3", "1/5", "6/1"]))
    if kind == 2:
        event, ans = random.choice([
            ("rolling a 7 on a normal dice", "Impossible"),
            ("the sun rising tomorrow", "Certain"),
            ("rolling a number less than 7 on a normal dice", "Certain"),
            ("getting heads or tails when you flip a coin", "Certain"),
            ("rolling a 1 on a normal dice", "Unlikely"),
            ("rolling more than 1 on a normal dice", "Likely"),
            ("picking a red counter from a bag of 9 red and 1 blue", "Likely"),
            ("picking a blue counter from a bag of 9 red and 1 blue", "Unlikely"),
        ])
        return q(f"How likely is {event}?", ans, choice(ans, ["Impossible", "Unlikely", "Likely", "Certain"]))
    r, b = random.sample([1, 2, 3, 4, 5, 6], 2)
    ans = frac(Fraction(r, r + b))
    return q(f"A bag has {r} red and {b} blue counters. You pick one without looking. What is the probability it is red? (simplest form)",
             ans, choice(ans, [frac(Fraction(b, r + b)), f"{r}/{b}", frac(Fraction(1, r + b)), frac(Fraction(r + 1, r + b + 1))]))


def probability_medium():
    kind = random.randrange(4)
    if kind == 0:
        p = Decimal(random.randint(1, 9)) / 10
        return typed_or_choice(f"The probability that it rains tomorrow is {num(p)}. What is the probability that it does not rain?",
                               num(1 - p), [num(p), num(1 + p), "0"])
    if kind == 1:
        what, n = random.choice([("an even number", 3), ("an odd number", 3), ("a number greater than 4", 2),
                                 ("a number less than 3", 2), ("a 5 or a 6", 2), ("a prime number (2, 3 or 5)", 3),
                                 ("a multiple of 3", 2)])
        ans = frac(Fraction(n, 6))
        return q(f"You roll a fair dice (1 to 6). What is the probability of rolling {what}? (simplest form)", ans,
                 choice(ans, [f"{n}/{n + 6}", "1/6", frac(Fraction(n + 1, 6)), frac(Fraction(max(n - 1, 1), 6)) if n > 2 else "2/3"]))
    if kind == 2:
        times = random.choice([30, 60, 120, 600])
        return typed_or_choice(f"You roll a fair dice {times} times. About how many times would you expect to roll a 6?",
                               num(times // 6), [num(times // 2), num(times // 3), num(6)])
    g, r, b = random.randint(1, 5), random.randint(1, 5), random.randint(1, 5)
    total = g + r + b
    ans = frac(Fraction(g + r, total))
    return q(f"A bag has {g} green, {r} red and {b} blue marbles. What is the probability of picking one that is not blue? (simplest form)",
             ans, choice(ans, [frac(Fraction(b, total)), frac(Fraction(g, total)), f"{g + r}/{b}", frac(Fraction(g + r + 1, total + 1))]))


def probability_hard():
    kind = random.randrange(4)
    if kind == 0:
        n = random.choice([2, 3])
        ans = frac(Fraction(1, 2 ** n))
        return q(f"You flip a fair coin {n} times. What is the probability of getting heads every time?", ans,
                 choice(ans, [frac(Fraction(1, 2 * n)), "1/2", frac(Fraction(n, 2 ** n))]))
    if kind == 1:
        total = random.choice([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
        ways = sum(1 for a in range(1, 7) for b in range(1, 7) if a + b == total)
        ans = frac(Fraction(ways, 36))
        return q(f"You roll two fair dice and add the scores. What is the probability of a total of {total}? (simplest form)", ans,
                 choice(ans, [frac(Fraction(1, 12)) if ways != 3 else "1/11", frac(Fraction(ways, 12)) if ways < 12 else "1/2",
                              frac(Fraction(ways + 1, 36)), "1/11"]))
    if kind == 2:
        r, b = random.randint(2, 5), random.randint(2, 5)
        total = r + b
        ans = frac(Fraction(r, total) * Fraction(r - 1, total - 1))
        return q(f"A bag has {r} red and {b} blue counters. You take two, without putting the first back. What is the probability both are red? (simplest form)",
                 ans, choice(ans, [frac(Fraction(r, total) ** 2), frac(Fraction(r, total)), frac(Fraction(2 * r, total * 2 - 1)),
                                   frac(Fraction(r - 1, total))]))
    a, b = Decimal(random.randint(1, 4)) / 10, Decimal(random.randint(1, 4)) / 10
    ans = 1 - a - b
    return typed_or_choice(f"A spinner lands on red, blue or green. P(red) = {num(a)} and P(blue) = {num(b)}. What is P(green)?",
                           num(ans), [num(a + b), num(1 - a), num(ans + Decimal('0.1'))])


GENERATED = {
    "fractions": (fractions_easy, fractions_medium, fractions_hard),
    "decimals": (decimals_easy, decimals_medium, decimals_hard),
    "percentages": (percentages_easy, percentages_medium, percentages_hard),
    "negatives": (negatives_easy, negatives_medium, negatives_hard),
    "order-of-operations": (order_easy, order_medium, order_hard),
    "powers-roots": (powers_easy, powers_medium, powers_hard),
    "sequences": (sequences_easy, sequences_medium, sequences_hard),
    "inequalities": (inequalities_easy, inequalities_medium, inequalities_hard),
    "ratio": (ratio_easy, ratio_medium, ratio_hard),
    "angles": (angles_easy, angles_medium, angles_hard),
    "area-perimeter": (area_easy, area_medium, area_hard),
    "volume": (volume_easy, volume_medium, volume_hard),
    "coordinates": (coordinates_easy, coordinates_medium, coordinates_hard),
    "averages": (averages_easy, averages_medium, averages_hard),
    "probability": (probability_easy, probability_medium, probability_hard),
}


def make_level(maker):
    """20 different questions from one maker function."""
    out, seen, tries = [], set(), 0
    while len(out) < PER_LEVEL:
        tries += 1
        if tries > 5000:
            raise RuntimeError(f"{maker.__name__} can't make {PER_LEVEL} different questions")
        item = maker()
        if item is None or item["question"] in seen:
            continue
        if item["options"] is not None:
            if len(set(item["options"])) != len(item["options"]) or item["answer"] not in item["options"]:
                continue
        if item["options"] is not None:
            # Options are shown on buttons, so give them real minus signs.
            # (The answer stays "-5": the server treats − and - the same.)
            item["options"] = [o.replace("-", MINUS) for o in item["options"]]
        seen.add(item["question"])
        out.append(item)
    return out


def main():
    random.seed(2026)
    seed = json.loads(SEED_PATH.read_text(encoding="utf-8"))

    seed["topics"] = [
        {"id": tid, "name": name, "description": desc, "icon": icon, "position": i + 1,
         "category": category, "minGrade": lo, "maxGrade": hi}
        for i, (tid, name, icon, category, lo, hi, desc) in enumerate(TOPICS)
    ]

    exercises = [e for e in seed["exercises"] if e["topic"] not in GENERATED]
    for tid, makers in GENERATED.items():
        for difficulty, maker in enumerate(makers, start=1):
            for item in make_level(maker):
                exercises.append({"topic": tid, "difficulty": difficulty, **item})
    seed["exercises"] = exercises

    SEED_PATH.write_text(json.dumps(seed, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{len(seed['topics'])} topics, {len(exercises)} exercises written to {SEED_PATH.name}")


if __name__ == "__main__":
    main()
