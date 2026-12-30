// Local fractions of the plot. The drag starts off-center, changes direction,
// moves while Shift is pressed and is then canceled on a second move.
module.exports = {
  views:['MAP','SCATTER','BIN','MORAN','CLUSTER','SIGNIFICANCE'],
  config:{method:'queen',field:'Litercy',permutations:999,seed:12345,alpha:0.05},
  steps:[
    ['down',.16,.21],['move',.32,.46],['move',.48,.62],['up',.48,.62],
    ['down',.24,.35,'add'],['move',.29,.39],['move',.37,.45],
    ['move',.48,.51],['move',.62,.58],['move',.55,.47],['up',.55,.47],
    ['down',.55,.47],['move',.23,.35],['cancel'],
    ['down',.55,.47],['up',.55,.47],
    ['down',.11,.12,'add'],['move',.36,.53],['up',.36,.53],
    ['dismiss'],['clear']
  ]
};
