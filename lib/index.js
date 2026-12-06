import './Utils/long-safe.js';
import makeWASocket from './Socket/index.js';
import chalk from "chalk";
console.log(chalk.hex("#00c2ff")(`
 ___    __    _  _  _  _    ____    __    ____  __    ___ 
/ __)  /__\  ( )/ )( \/ )  (  _ \  /__\  (_  _)(  )  / __)
\__ \ /(__)\  )  (  \  /    ) _ < /(__)\  _)(_  )(__ \__ \
(___/(__)(__)(_)\_) (__)   (____/(__)(__)(____)(____)(___/
`));
console.log(chalk.hex("#00c2ff")("Baileys-Based WhatsApp Web Library\n"));
console.log(chalk.gray("Thanks For Using This Baileys"));
console.log(chalk.cyan("Creator : https://t.me/SakyCrshh\n"));
export * from '../WAProto/index.js';
export * from './Utils/index.js';
export * from './Types/index.js';
export * from './Defaults/index.js';
export * from './WABinary/index.js';
export * from './WAM/index.js';
export * from './WAUSync/index.js';
export * from './Store/index.js';
export { makeWASocket };
export default makeWASocket;