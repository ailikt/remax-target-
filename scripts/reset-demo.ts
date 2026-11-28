// Demo verilerini sıfırlar: npm run demo:reset
import { FileStore } from "../src/lib/data/file-store";
new FileStore().reset();
console.log("Demo verileri sıfırlandı. Uygulama ilk açılışta demo verisini yeniden oluşturacak.");
