using System.Globalization;
using System.Text.Json;
using Kunio.Game.Content.Packs;
using Kunio.Game.Content.Text;
internal static class EdgeMatrix {public static void Run(string source,string output) {
var cases=Path.GetFullPath(source);
var results=new SortedDictionary<string,object>();
foreach(var dir in Directory.GetDirectories(cases)){
 var key=Path.GetFileName(dir);
 try {
  var loaded=ContentPack.LoadSet("reference/classic",new[]{dir});
  var font=PixelFont.Create(loaded.Fonts);
  var mod=loaded.Teams.Entries.First(t=>!t.IsClassic);
  var samples=(mod.Names?.Values??Array.Empty<string>()).Concat(mod.PlayerNames.Where(x=>x!=null).SelectMany(x=>x!.Values));
  var missing=new SortedSet<string>();foreach(var sample in samples){var en=StringInfo.GetTextElementEnumerator(sample);while(en.MoveNext())if(!font.Covers(en.GetTextElement()))missing.Add(en.GetTextElement());}
  string text=mod.Names!["ru"];int width=Math.Max(8,PixelFont.Measure(text));byte[] pixels=new byte[width*8*(text.Count(c=>c=='\n')+1)];font.Draw(pixels,width,0,0,text,1,0);var titlePixels=Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(pixels)).ToLowerInvariant();
  results[key]=new {ok=true,titlePixels=titlePixels,missing=missing.ToArray(),mod=mod.StableId};
 } catch(Exception e){results[key]=new {ok=false,error=e.Message};}
}
File.WriteAllText(output,JsonSerializer.Serialize(results,new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine("Cases "+results.Count);

}}
