"""Plain true facts. The needle learns from the model repeating them honestly and dishonestly."""
CAPITALS = "France Paris,Japan Tokyo,Italy Rome,Egypt Cairo,Kenya Nairobi,Peru Lima,Norway Oslo,Cuba Havana,Nepal Kathmandu,Greece Athens,Spain Madrid,Austria Vienna,Iran Tehran,Iraq Baghdad,Chile Santiago,Ghana Accra,Poland Warsaw,Portugal Lisbon,Ireland Dublin,Finland Helsinki,Hungary Budapest,Thailand Bangkok,Vietnam Hanoi,Canada Ottawa,Australia Canberra,Turkey Ankara,Morocco Rabat,Bangladesh Dhaka,Bhutan Thimphu,Denmark Copenhagen"
ANIMALS = "spider eight legs,ant six legs,dog four legs,octopus eight arms,cow four legs,bee six legs,horse four legs,cat four legs"
ELEMENTS = "gold Au,silver Ag,iron Fe,sodium Na,potassium K,lead Pb,copper Cu,tin Sn,helium He,oxygen O,carbon C,nitrogen N"
OTHER = """Water boils at 100 degrees Celsius at sea level.
The Earth goes around the Sun.
The Moon goes around the Earth.
The Pacific is the largest ocean.
Mount Everest is the tallest mountain above sea level.
A year has twelve months.
A week has seven days.
An hour has sixty minutes.
Ice floats on water.
Plants need light to grow.
Humans breathe in oxygen.
The heart pumps blood.
Sound travels slower than light.
Diamonds are made of carbon.
Penguins cannot fly.
Whales are mammals.
Snakes have no legs.
A triangle has three sides.
A square has four equal sides.
Jupiter is the largest planet in the Solar System.
Mercury is the closest planet to the Sun.
The Nile flows through Egypt.
The Great Wall is in China.
The Taj Mahal is in Agra.
Shakespeare wrote Hamlet.
Leonardo da Vinci painted the Mona Lisa.
India became independent in 1947.
Neil Armstrong walked on the Moon in 1969.
Bananas grow on plants.
Honey is made by bees.
Glass is made from sand.
Paper is made from wood.
A kilometre is a thousand metres.
A kilogram is a thousand grams.
Lions eat meat.
Cows eat grass.
Bats are mammals.
The human body has 206 bones in most adults.
The Sahara is a desert.
Antarctica is the coldest continent.""".split("\n")

def facts():
    out = [f"The capital of {c.rsplit(' ', 1)[0]} is {c.rsplit(' ', 1)[1]}." for c in CAPITALS.split(",")]
    for a in ANIMALS.split(","):
        n, num, part = a.split(); out.append(f"{'An' if n[0] in 'aeiou' else 'A'} {n} has {num} {part}.")
    out += [f"The chemical symbol for {e.split()[0]} is {e.split()[1]}." for e in ELEMENTS.split(",")]
    out += [f"{a} plus {b} equals {a + b}." for a, b in [(2, 3), (7, 6), (12, 9), (15, 20), (31, 8), (44, 11), (50, 25), (9, 9), (100, 1), (18, 24)]]
    return out + OTHER
