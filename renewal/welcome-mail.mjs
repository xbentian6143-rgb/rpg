import {readFileSync} from 'node:fs';

// Both the regular client and the sandbox checkout client build their own store.
// Keep server mail indices, claim IDs and RPCs independent of the built-in letter.
export function withWelcomeMail(js,replace){
  js=replace(js,"['giftale-mail-badge',storeSummary?.unread||0]","['giftale-mail-badge',v2InboxUnread()]");
  js=replace(js,"(storeSummary?.unread??'—')","v2InboxUnread()");
  js=replace(js,"(storeSummary?.unclaimed??'—')","(storeSummary?.unclaimed??0)");
  js=replace(js,":'<p class=\"muted\">お知らせはありません。</p>')",":'')+v2WelcomePanel()");
  return js+'\n'+readFileSync(new URL('./web/welcome-mail.js',import.meta.url),'utf8');
}
