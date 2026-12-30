// A temporary VFS projection of the official Buildings 14.0.0 archive.
// Keep the original cache entry intact for full-library fallback.
const revision = "ad48324b74e9751e2e49dac5fe3c4dcb546755a2";
const prefix = "modelica-buildings-" + revision + "/Buildings/";
export const archiveURL = "https://libraries.openmodelica.org/cache/github.com/lbl-srg/modelica-buildings/archive/" + revision + ".zip";
export const externalsURL = "https://libraries.openmodelica.org/precompiled/wasm32-wasip1/omc-1/Buildings-wasm32-wasip1-5ea31497e343e520.zip";
export const mount = "/studio/Buildings/";

const packages = new Map([
  ["", ["BaseClasses","BoundaryConditions","Controls","Electrical","Fluid","HeatTransfer","Media","Templates","Types","Utilities"]],
  ["Templates", ["Components"]],
  ["Templates/Components", ["Controls"]],
  ["Templates/Components/Controls", ["StatusEmulator"]],
  ["Electrical/AC", ["OnePhase","Interfaces"]],
  ["Controls", ["OBC","Types","Interfaces","Continuous","SetPoints"]],
  ["Controls/OBC", ["CDL","Utilities","ASHRAE"]],
  ["Controls/OBC/ASHRAE", ["G36"]],
  ["Controls/OBC/ASHRAE/G36", ["Plants","Generic","Types"]],
  ["Fluid", ["BaseClasses","Actuators","Boilers","Chillers","Delays","Humidifiers","Data","HeatExchangers","Interfaces","MixingVolumes","Movers","Sensors","Sources","Storage","Types","Utilities","FixedResistances"]],
  ["Utilities", ["Diagnostics","Math","Psychrometrics","Time"]],
  ["Fluid/Movers/Data", ["Generic"]]
]);
const unused = new Set(["Examples","Validation","UsersGuide","Tutorial","Tutorials"]);
function include(path) {
  if (path.startsWith("Examples/")) return /^Examples\/(?:(?:Tutorial|ChillerPlant)\/)?package\.(?:mo|order)$/.test(path) ||
    /^Examples\/ChillerPlant\/(DataCenter|Guideline36)\//.test(path) ||
    /^Examples\/Tutorial\/(SpaceCooling|Boiler|CDL|SimpleHouse)\/.*(?:\.mo|package\.order)$/.test(path);
  if (path.startsWith("Resources/")) return /^Resources\/(weatherdata|C-Sources|Include)\//.test(path);
  if (!path.endsWith(".mo") && !path.endsWith("/package.order") && path !== "package.order") return false;
  let parent = "";
  for (const part of path.split("/")) {
    if (part === "package.mo" || part === "package.order") break;
    const allowed = packages.get(parent);
    const name = part.replace(/\.mo$/, "");
    if (unused.has(name) || (allowed && !allowed.includes(name))) return false;
    parent = parent ? parent + "/" + part : part;
  }
  return true;
}

// Read the ZIP32 directory of this pinned release. Other layouts use OMC's
// regular installer. Only selected entries are inflated, in bounded batches.
export async function projectBuildings(bytes, write) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = i => view.getUint16(i, true), u32 = i => view.getUint32(i, true);
  const decoder = new TextDecoder(), encoder = new TextEncoder();
  let end = bytes.length - 22;
  while (end >= 0 && end >= bytes.length - 65557 && u32(end) !== 0x06054b50) end--;
  if (end < 0 || end < bytes.length - 65557 || u16(end+20) + end + 22 !== bytes.length)
    throw new Error("Unsupported Buildings archive");
  let pos = u32(end+16), total = 0;
  const entries = [], omitted = new Set();
  for (let i = 0; i < u16(end+10); i++) {
    if (u32(pos) !== 0x02014b50) throw new Error("Invalid ZIP directory");
    const n = u16(pos+28);
    const path = decoder.decode(bytes.subarray(pos+46,pos+46+n));
    const offset = u32(pos+42), size = u32(pos+24), length = u32(pos+20), method = u16(pos+10);
    pos += 46 + n + u16(pos+30) + u16(pos+32);
    if (!path.startsWith(prefix) || path.endsWith("/")) continue;
    const file = path.slice(prefix.length);
    if (!include(file)) {
      if (file.endsWith(".mo")) omitted.add(file.replace(/(?:\/package)?\.mo$/, ""));
      continue;
    }
    total += size;
    if (total > 64*1024*1024 || !/^[\w./-]+$/.test(file) || file.includes("..") ||
        u32(offset) !== 0x04034b50 || ![0,8].includes(method)) throw new Error("Unexpected Buildings entry");
    const start = offset + 30 + u16(offset+26) + u16(offset+28);
    entries.push({file, size, method, data:bytes.subarray(start,start+length)});
  }
  if (!entries.some(entry => entry.file === "package.mo")) throw new Error("Missing Buildings package");
  async function unpack({file, size, data, method}) {
    if (method === 8) {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      data = new Uint8Array(await new Response(stream).arrayBuffer());
    }
    if (data.length !== size) throw new Error("Incomplete Buildings entry");
    if (file.endsWith("package.order")) {
      const dir = file.slice(0,-"package.order".length);
      const lines = decoder.decode(data).split(/\r?\n/);
      data = encoder.encode(lines.filter(line => !omitted.has(dir + line.trim())).join("\n"));
    }
    return {path:mount + file, bytes:data};
  }
  for (let i = 0; i < entries.length; i += 64) {
    const batch = await Promise.all(entries.slice(i,i+64).map(unpack));
    if (write(batch) !== batch.length) throw new Error("Buildings VFS write failed");
  }
  return entries.length;
}
