import {createClient} from "@supabase/supabase-js";
const url=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase=url&&key?createClient(url,key):null;
export async function submitAnswer(teamId,questionId,option,attemptId=crypto.randomUUID()){
  if(!supabase)throw Error("Configura o Supabase.");
  const {data,error}=await supabase.rpc("submit_answer",{p_team_id:teamId,p_question_id:questionId,p_option:option,p_attempt_id:attemptId});
  if(error)throw error;return data;
}
export function subscribeToTeam(teamId,onRefresh){
  if(!supabase)throw Error("Configura o Supabase.");
  const channel=supabase.channel("team-"+teamId).on("postgres_changes",{event:"*",schema:"public",table:"progress",filter:"team_id=eq."+teamId},onRefresh).subscribe(s=>{if(s==="SUBSCRIBED")onRefresh();});
  return ()=>supabase.removeChannel(channel);
}
