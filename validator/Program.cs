using Kunio.Game.Content.Packs;
using Kunio.Game.Content.TeamFiles;
using Kunio.Game.Core.Sprites;
using System.Security.Cryptography;
var pack=ContentPack.LoadSet("reference/classic",args.Skip(1).ToArray());
var image=T358SpriteImage.Parse(pack.SpriteImage!);
Directory.CreateDirectory("qa/native");
foreach(var t in pack.Teams.Entries){
var a=t.ArtData==null ? TeamArt.FromImage(image,t.ClassicIndex) : TeamArt.Parse(t.ArtData);
var name=t.StableId.Replace('/','_');
File.WriteAllBytes("qa/native/"+name+".bin",a.ToBytes());
File.WriteAllBytes("qa/native/"+name+".json",TeamDraft.Of(t,Kunio.Game.Content.Text.Strings.Create("ru",pack.Text),"classic").ToJson());
File.WriteAllBytes("qa/native/"+name+".png",TeamArtSheet.Export(image,a,t.ClassicIndex));
if(args.Length>0 && args[0]=="png" && t.ArtData!=null){var problems=new List<ArtProblem>();var r=TeamArtSheet.Import(image,a,t.ClassicIndex,File.ReadAllBytes("qa/web.png"),problems);using var digest=IncrementalHash.CreateHash(HashAlgorithmName.SHA256);var list=new List<T358Piece>();for(int n=0;n<6;n++)foreach(var keep in new[]{false,true})for(int frame=0;frame<256;frame++)if(image.PlayerFrame(frame,list)){var cell=new PlayerCell(image,a,t.ClassicIndex,n,frame,keep);digest.AppendData(cell.Index.Select(v=>(byte)(v&15)).ToArray());}Console.WriteLine("CELLS "+Convert.ToHexString(digest.GetHashAndReset()).ToLowerInvariant());Console.WriteLine("SHEET "+(r!=null && a.ToBytes().SequenceEqual(r.ToBytes()))+" "+string.Join(";",problems.Take(5)));}
Console.WriteLine(name+" "+Convert.ToHexString(SHA256.HashData(a.ToBytes()))+" "+t.PlayerNames.Count);
}
