// Opt-in: node tools/audit-key-contexts.cjs
// Executes the packed game's source handlers with world effects stubbed.
// A nonzero result identifies a routing conflict, not a Playwright failure.
const { readFileSync } = require("node:fs");
const path = require("node:path");
const read = file => readFileSync(path.join(__dirname, "..", "src", file), "utf8");
const part = (file, first, last) => {
  const source = read(file), start = source.indexOf(first);
  const end = source.indexOf(last, start + first.length);
  if (start < 0 || end < 0) throw Error("Input handler moved: " + file);
  return source.slice(start, end);
};
const run = new Function("context", "key", `
let openingActive=false,openingKey=null,workPanel=false,sagaPage={open:false};
let community={panel:{open:false}},book={open:false},renderer=true,mapOpen=false;
let phone=context==="phone",intro=false,shop={open:false},shopping=false,race=false;
let bmwOpen=false,wardrobeOpen=false,classicMode=false,tracksPage=false,errand=null;
let craft=context==="boat"?{kind:"boat",air:0,speed:0}:null,hop=0;
let s={foot:!craft&&context!=="car",car:context==="car",jail:context==="jail"?60:0,money:100,scooter:false};
let myCar={userData:{}},keys={},physicalKeys=new Map(),aid={open:false},bail=25;
const actions=[], nope=()=>false, effect=name=>()=>actions.push(name);
const optionsKey=nope,mapKey=nope,bmwKey=nope,wardrobeKey=nope,heroControlsLocked=nope;
const nearLadder=nope,nearCraft=nope,nearCar=nope,shopKey=nope,aidKey=nope,jobPhone=nope;
const onGallery=nope,kneeling=nope;
const toggleCar=effect("car"),leaveCraft=effect("leave boat"),leaveJail=effect("bail"),act=effect("interact"),bell=effect("bell");
const atPrisonGate=nope,atWork=nope,shopUse=nope,jobKey=nope;
const roadside={nearCyclist:nope,nearStray:nope,near:nope};
const sideJob=id=>actions.push("job:"+id);
`+part("settings.js","const keyProfiles","function bindingLabel")+`let prefs={bindings:loadBindings()};
`+part("game.html","function controlProfile","    window.onkeydown")+
part("craft.js","function craftKey","function craftRows")+
part("prison.js","function jailKey","function updatePrison")+
part("play.js","function phoneKey","function quiet")+
part("view.js","function isCrouching","function useEyeView")+`
gameKey({key,code:"Audit-"+key,preventDefault(){}});
if(isCrouching()) actions.push("crouch");
return actions;`);
const cases = [
  ["foot","u",["crouch"]],
  ["phone","u",["job:post"]],
  ["foot","e",["interact"]],
  ["car","g",["car"]],
  ["boat","g",["leave boat"]],
  ["jail","g",[]],
  ["jail","1",["bail"]],
];
function singleAction(actual, expected) {
  return JSON.stringify(actual) === JSON.stringify(expected);
}
// Fail closed if a second effect could pass the diagnostic itself.
if (!singleAction(["a"], ["a"]) || singleAction(["a","b"], ["a"]))
  throw Error("Key diagnostic self-check failed");
if (process.argv.includes("--self-check")) {
  console.log("OK: extra-action sensitivity");
} else {
  for (const [mode,key,expected] of cases) {
    const actual = run(mode,key), ok = singleAction(actual,expected);
    console.log(`${ok?"PASS":"FAIL"} ${mode}/${key}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    if (!ok) process.exitCode = 1;
  }
}
