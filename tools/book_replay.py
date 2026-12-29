"""Reproduce the arithmetic and UI contracts of recorded textbook visits."""
from prepare import digest


def ordered_sum(values):
    # The original captures used left-to-right binary64 addition. Python 3.12+
    # sum() can round differently, including at the grid's 12th decimal place.
    total = 0.0
    for value in values:
        total += value
    return total


# Pin both hosts independently of the mutable bookNN.json reports. New captures
# use the current UI contract even if they happen to have the old field shape.
RECORDED_UI = {
    19: (
        '2235224740c2f85c81a7c1bb45d75a17306589e289696a07fc38ec046fb49693',
        'd56f5fcf31df6d72370c5635eef4cc4a0e005ced49e62b68ba43bf1e5a8800a1',
    ),
    31: (
        '5f957a446c28d2712a670ce1c7dd072a474cbdba4d5b429183313839354954f6',
        'e4853a8862ba15ad69263d419ce4d53c50422a1a4ad110eaccc065c6dab6893b',
    ),
    36: (
        'eed4f01472862aca5d54605b422d5c2457ea866f057ff66556b8f9a39a3cd12e',
        'd89dbcc3df74d47ae277c10f12493e326a876f1d0d6504f8cf5c96d71d51ef35',
    ),
    112: (
        'f6f8191b7030625f8f6db3b48b1e512114943e9c9623b2c1d322a04adeb6c7a3',
        '9b40ebaecfd5a64b23ca48678191a47262163455fad4506698fc07650c8ef89b',
    ),
    125: (
        'd3acaa48fad301ed7b7aad48dfb0c2475754256407bff92f0eb270e0fa06c736',
        '4dc0613b5abbdef4041f43b3fc292c3e61917e1bd22e9c1685a741bf3bb590bf',
    ),
    140: (
        'dc617768c5cf2d6d60224bdeb013649a1b483d3809b760b0f7341239498e2a3c',
        'aa907975c66194ece762b65ce0441b763fcc9dd10bbaaca2cb393060f9ad9eb2',
    ),
}


def recorded_ui(folder, batch):
    return batch in RECORDED_UI and tuple(
        digest(folder / f'{host}-visit{batch}.json') for host in ('native', 'web')
    ) == RECORDED_UI[batch]
