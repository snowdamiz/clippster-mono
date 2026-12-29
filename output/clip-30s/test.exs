import ClippsterServer.AccountsFixtures
alias ClippsterServer.Repo
Logger.configure(level: :error)
:ok=Ecto.Adapters.SQL.Sandbox.checkout(Repo,ownership_timeout: 1800000)
user=active_creator_fixture() |> with_credits!(100)
{:ok, token}=ClippsterServer.Auth.TokenGenerator.generate_token(%{
 "sub"=>"#{user.provider}:#{user.provider_id}","user_id"=>user.id,"provider"=>user.provider,"provider_id"=>user.provider_id,"email"=>user.email,"iat"=>DateTime.to_unix(DateTime.utc_now()),"exp"=>DateTime.to_unix(DateTime.add(DateTime.utc_now(),3600))})
Process.put(:test_auth,token)
defmodule Test30 do
  def post(route,body) do
    conn=Phoenix.ConnTest.build_conn()
      |> Plug.Conn.put_req_header("authorization","Bearer "<>Process.get(:test_auth))
      |> Plug.Conn.put_req_header("content-type","application/json")
      |> Phoenix.ConnTest.dispatch(ClippsterServerWeb.Endpoint,:post,"/api/ai/video/"<>route,Jason.encode!(body))
    result=Jason.decode!(conn.resp_body)
    if conn.status != 200,do: raise("#{route} #{conn.status} "<>inspect(result["error"],printable_limit: 290))
    result
  end
  def read(n), do: Jason.decode!(File.read!(n<>".json"))
  def save(n,data), do: File.write!(n<>".json",Jason.encode!(data))
  def tools(op) do
    {out,code}=System.cmd("node",["runner.mjs",op],stderr_to_stdout: true)
    IO.puts(String.slice(out,0,750))
    0=code
  end
  def drive(run,input,index) do
    case post("runs/#{run}/turn", input) do
      %{"type"=>"tools","calls"=>calls}->
        IO.inspect(Enum.map(calls,& &1["name"]))
        save("calls",calls)
        save("turn-#{index}",calls)
        tools("tools")
        drive(run,%{results: read("results")},index+1)
      %{"type"=>"finish","message"=>msg}->
        IO.puts(msg)
        tools("finish")
        completed=post("runs/#{run}/complete",%{document: read("document"),composition_files: read("files")})
        save("completed",completed)
        IO.puts("RUN COMPLETE")
      err -> IO.inspect(err,limit: 4,printable_limit: 180);raise "Failed"
    end
  end
end
File.cd!("../output/clip-30s")
alias Test30, as: T
prompt="Edit my one uploaded 30-second racing clip into a polished motorsport broadcast highlight. Preserve the original audio at unity gain and ALL 30 seconds in order at 1x. No added music, voiceover, SFX, replacement footage, cuts that skip or repeat frames, intro or outro cards. Use one uninterrupted m1 shot, sourceIn 0, duration 30, clipAudio 1, music null. Deliver 1920x1080 30fps. Layer premium animated graphics and true transition wipes over the footage. A continuous camera with subtle eased pushes into the car and releases timed to the drift and finish. Avoid cropping the corner HUD and webcam for long. Design an original racing broadcast identity, crisp white italic bold condensed type, dark ink, warm vermilion and small check patterns. Opening animated lower third 'NIGHT RUN' with 'RACE HIGHLIGHTS' then clear out. Use the actual PERFECT DRIFT x4 moment near 8s to motivate a short diagonal racing stripe wipe, kinetic drift callout with a path trace / counter, then a different tracking move during the P3 to P2 pass at 18s, and a checkered flag transition into a finish-line graphic without claiming a win (the HUD still shows P2) timed to the PHOTO FINISH near 24s. Keep lower thirds off the car, top HUD, central race messages and bottom-right speed. Leave quiet spaces and return to clean footage at end. No invented telemetry, sponsors or claims. Make it professional, sophisticated, with real animation and transparent gaps. Use set_plan now, with all beats footage m1 totaling exactly 30 seconds."
settings=%{style: "gaming",voice: "off",speed: 1,volume: 1, pronunciation: ""}
hash=Base.encode16(:crypto.hash(:sha256,File.read!("Before-30s.mp4")),case: :lower)
media=%{id: "m1",name: "Before-30s.mp4",kind: "video",duration: 30,width: 1280,height: 720,contentHash: hash,hasAudio: true,path: Path.expand("Before-30s.mp4")}
T.save("media",[media])
%{"id"=>id}=T.post("sessions",%{name: "Night Run",motion_graphics: "full",compose_music: false,aspect_ratio: "16:9",production: settings, media_items: [media]})
segments=for i<-0..7,do: %{index: i,start: 4*i,end: min(30,4*i+4)}
label=T.post("sessions/#{id}/label-source",%{content_hash: hash,chunk_key: "0-7",chunk_start: 0,kind: "video",media: Base.encode64(File.read!("analyze.mp4")),segments: segments})
T.save("labels",label)
IO.puts("Source labeled")
session=T.post("sessions/#{id}/plan",%{message: prompt})
plan=get_in(List.last(session["messages"]),["metadata","plan"])
if !plan, do: raise("No plan "<>List.last(session["messages"])["content"])
T.save("live-plan",plan)
IO.inspect(Enum.map(plan["beats"], &{&1["seconds"],&1["kind"]}))
T.tools("start")
%{"run"=>%{"id"=>run}}=T.post("sessions/#{id}/runs",%{request: "Build the approved plan. "<>hd(String.split(prompt,"Use set_plan")),kind: "generate",max_credits: 10})
T.drive(run,%{brief: T.read("brief")},0)
