import {Resend} from "resend";
import {sendSetup} from "./setupWindow.mjs";

export function sendLoginInvitation(db,user,member){
  if(process.env.VERCEL_ENV!=="production" || !process.env.RESEND_API_KEY) throw Error("Sending unavailable");
  return sendSetup(db,user,member,async(url,deadline)=>{
    const result=await new Resend(process.env.RESEND_API_KEY).emails.send({
      from:"Tryon History Museum <info@tryonhistorymuseum.org>",
      to:user.email,
      subject:"Set up your Tryon History Museum login",
      text:[
        "Welcome to the Tryon History Museum! Use the link below to verify your email and choose a password.",
        url,
        "This link works once and expires in 24 hours, on "+deadline+". Use the most recent invitation. If the link expires, open it and select Request a new link.",
        "If you weren’t expecting this invitation, please contact info@tryonhistorymuseum.org."
      ].join("\n\n")
    });
    return result.data?.id;
  });
}
