import scenarios from './scenarios.json' with {type:'json'};

// Keep CLI and archived report IDs stable when a scenario is renamed.
export function scenarioName(id:number):string {
  const name=(scenarios as Record<number,string>)[id];
  if (!name) throw Error('Unknown integration scenario '+id);
  return name;
}
