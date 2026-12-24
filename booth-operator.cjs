// Host-terminal-only witness commands. No network endpoint exposes these actions.
const readline=require('node:readline');
function command(room,line){
  const match=/^(witness|undo)\s+(Run \d+)$/i.exec(line.trim());
  if(!match)return 'Commands: witness Run 01 | undo Run 01 | help';
  const label='Run '+match[2].slice(4),value=match[1].toLowerCase()==='witness';
  if(!room.attest(label,value))return 'Completed run not found in the retained board.';
  return label+(value?' marked witnessed.':' witness mark removed.');
}
function attach(room){
  const input=readline.createInterface({input:process.stdin,output:process.stdout,prompt:'booth> '});
  console.log('Host commands: witness Run 01 | undo Run 01 | help');
  input.on('line',line=>{console.log(command(room,line));input.prompt();});input.prompt();
}
module.exports={command,attach};
