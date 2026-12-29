/* WonBack core: turns a quotes export into open money. No network, no DOM. */
(function (root) {
  const norm = s => String(s ?? '').replace(/[\u00a0\u202f\u2007]/g, ' ').trim();

  function parseCSV(text) {
    text = String(text).replace(/^\uFEFF/, '');
    const sepLine = text.match(/^sep=(.)\r?\n/i);
    if (sepLine) text = text.slice(sepLine[0].length);
    const sep = sepLine ? sepLine[1] : sniff(text);
    const rows = []; let row = [], cell = '', q = false, from = 0, back = 0;
    /* A quote mark that swallows rows and never closes properly, as in "24 in fan, is plain text. */
    for (let i = 0; i <= text.length; i++) {
      if (i === text.length) { if (!q || back++ > 200) break; i = from; cell = '"'; q = false; continue; }
      const c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; }
          else if (/\n/.test(cell) && i + 1 < text.length && text[i + 1] !== sep && !/\s/.test(text[i + 1]) && back++ < 200) { i = from; cell = '"'; q = false; }
          else q = false;
        }
        else cell += c;
      } else if (c === '"' && cell.trim() === '') { q = true; cell = ''; from = i; }
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    const out = rows.map(r => r.map(norm)).filter(r => r.some(Boolean));
    return sep === ',' ? rejoin(out) : out;
  }
  /* A hand-typed "Ann Beck,2,400" has one cell more than the headings, because 2,400 was cut in two. Put it back only when it fits exactly. */
  function rejoin(rows) {
    const A = /^(?:[A-Za-z]{0,3}[$€£₹] ?)?\d{1,3}$/, Z = /^\d{3}(?:\.\d+)?$/; let w = 0;
    return rows.map(r => {
      if (!w) { if (r.length > 1 && r.filter(Boolean).length > 1 && !r.some(c => /^\W*\d/.test(c))) w = r.length; return r; }
      if (r.length <= w) return r;
      const o = []; for (const c of r) { const l = o.length - 1; if (l >= 0 && Z.test(c) && (A.test(o[l]) || /^(?:[A-Za-z]{0,3}[$€£₹] ?)?\d{1,3}(?:,\d{3})+$/.test(o[l]))) o[l] += ',' + c; else o.push(c); }
      return o.length === w ? o : r;
    });
  }
  function sniff(text) {
    const lines = []; let q = false, cur = '';
    for (const c of text.slice(0, 20000)) {
      if (c === '"') q = !q;
      if (c === '\n' && !q) { lines.push(cur); cur = ''; if (lines.length > 25) break; } else if (!q) cur += c;
    }
    lines.push(cur);
    let best = ',', score = 0;
    for (const d of [',', ';', '\t', '|']) {
      const n = {}; lines.forEach(l => { const k = l.split(d).length - 1; if (k) n[k] = (n[k] || 0) + 1; });
      const s = Math.max(0, ...Object.entries(n).map(([k, v]) => v * Math.min(+k, 12)));
      if (s > score) { score = s; best = d; }
    }
    return best;
  }

  const NOT_DATE = /approv|accept|convert|expir|expiry|due|valid|updat|modif|last|follow|sign|clos|complete|start|birth|install/i;
  const AMOUNT = /^(?!(gst|vat|hst)\b)(?!.*\b(date|dated|on|by)\b)(?!.*(tax|discount|deposit|paid|cost|sub-?total|balance|owing|unit|hour|qty|quantity|invoiced|rate|margin|profit|due|count)).*(total|amount|value|price|quoted)/i;
  /* Notes are for the owner. They must never reach a message. */
  const NOT_TITLE = /memo|note|comment|internal|private|remark|address|date|status|#|\bno\.?$|number|\bid$|cost|price|total|amount|manager|owner|tech|sales/i;
  /* Safe by default: a phone or email column is used only when every word in its header can mean the customer. */
  const THEIRS = h => h.toLowerCase().split(/[^a-z]+/).filter(Boolean).every(w => /^(client|customer|homeowner|contact|primary|main|home|mobile|mob|cell|cellphone|phone|telephone|tel|number|no|num|email|e|mail|address|person|billing|bill|to|work|daytime|evening|s|numbers|emails|addresses|name|cust|ph|job|info|details)$/.test(w));
  const NOT_NAME = /e-?mail|phone|mobile|\bcell|address|\bid$|type|note|tag|rating|since|\bpo\b|comment|memo|remark|status|source|group|number|#|segment|class|city|\bzip|state|count|balance|total|amount|date|approv|sent|\blast\b|contacted|do.?not|don'?t|\bopt|\bok\b|consent|prefer|method|\brep\b|manager|owner$|service|value|score|language|portal|link|url/i;
  /* The owner wrote it in the file, so nobody in that row gets a message. */
  const flat = s => String(s ?? '').replace(/[’‘`]/g, "'").replace(/[-_\s]+/g, ' ').replace(/\be mail/gi, 'email').trim();
  const HOLD = /\b(do not|don'?t|stop) (call|contact|text|email|messag\w*|phone|phoning|follow|reach)\w*(?!\w* (before|after|until|till|between|during|on|at|if|too|(mon|tues|wednes|thurs|fri|satur|sun)days?|weekends?|landline|home|office)\b)|\bnever (call|contact|text|email|message|phone)\b|\bno (more|further) (call|contact|text|email|message|follow)|\bno (calls?|contact|texts?|follow.?ups?)( please)?[.!]?$|asked (us |me )?(not to|to not|to stop) (call|contact|text|email|messag|phon|follow)\w*|unsubscrib|\bopted out\b|\breplied stop\b|^stop\b[\s!.]*(\d[\d\/. -]*)?$|\b(said|says|texted|replied|sent|texted back|replied with) [\"']?stop\b[\"']?(?! (by|in|at|off|over))|\bleave (me|us|him|her|them) alone\b|\bleft alone\b|(\bnot|n['’]?t|\bnever) (want|wish) to hear from (us|me|you)\b(?! (before|until|till))|\b(does not|doesn'?t) want contacting\b|\b(do not|don'?t|stop) (msg|msging|txt|txting)\b|\bblack ?listed\b|\b(take|taken|remove) off (the |our |my )?(\w+ )?list\b(?! ?price)|\bdo not disturb\b|\bne pas (appeler|contacter|texter|rappeler)\b|\b(remove|take) (me|us|him|her|them) (off|from) (your |our |the |my |this )?((call|mailing|contact|text|email|phone) )?(list|database|system)|\boff (your|our|the|my) (call |mailing |contact )?list|(\bnot to|\b(should|must) not|^not) be (contacted|called|texted|emailed|messaged|phoned|rung)\b|\b(does not|do not|doesn'?t|don'?t) want (to be (contacted|called|texted|emailed|messaged|phoned|rung)|contact|calls|texts|messages)\b|\b(do not|don'?t) ring\b(?! (before|after|until|till|between|during|on|at|if|too)\b)|\bremoved? from (the |our |your |my )?((call|mailing|contact|text|email) )?list\b(?! ?price)|\bdnc\b|\bdeceased\b|\bpassed away\b|\b(customer|client|he|she|husband|wife|owner|homeowner|mom|dad|mother|father|mrs?\.? \w+) (has |just |recently )?died\b/i;
  /* A note that starts by saying the customer chose somebody else or is not interested. */
  const GONE = /^((we|i) )?(lost|did ?n[o'’]?t get|did not get) (the |this )?(job|work)$|^((they|he|she|customer|client|we|has|have|is|are|was|quote|job) )*(declined|rejected|(not|no longer) (going ahead|proceeding)|decided (not to (go ahead|proceed)|against it)|no longer (needed|required)|lost( to\b.*| on price)?|said no|went elsewhere|gone elsewhere|going elsewhere|no longer wants? (it|this|the job|to go ahead)|does ?n[o'’]?t want (it|this|the job)( any ?more)?|(found|got|has|using) (someone|somebody|one|another \w+)( else| cheaper)?( to do it| doing it| in)?|got it (done )?cheaper( elsewhere)?|too (dear|expensive)|(already |just )?(had|got) it (done|fixed|sorted|replaced)( already| by .{2,40}| elsewhere)?|already (done|sorted|fixed|replaced|got one))$|^((they|he|she|customer|client|has|have|is|are|was) )*(not|no longer) interested\b(?! (in|right now|now|yet|until|till|at|for now|atm|this|just)\b)|^((they|he|she|customer|client|has|have|had) )*(went|gone) with (?!(the|our|us|option|opt|bigger|smaller|larger|cheaper|standard|basic|premium|ducted|split|multi|mini|reverse|inverter|heat|gas|electric|family|friends|kids|wife|husband|his|her|their|my|\d|daikin|mitsubishi|fujitsu|panasonic|samsung|lg|toshiba|hitachi|carrier|trane|lennox|rheem|goodman|bosch|gree|haier|actron\w*|rinnai|braemar|york|bryant|amana|a (bigger|smaller|larger|different (unit|size|model)))\b)\w|^((they|he|she|customer|client|has|have|are|is) )*(going with|chose|picked|hired|using|used) (another|someone|some one|somebody|a competitor|a mate|other (company|contractor|installer)|a different (company|contractor|installer))\b/i;
  /* A note that starts by saying the job is already sold or done. A visit, a question or something still owed is not that. */
  const INSTALLED = /^installed( on (?!(19|20)\d\d).*|,? \d{1,2}[\/.-]\d.*|,? \d{1,2} (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*.*)?$/i;
  const QUOTE_YES = /^(the )?(quote|estimate) (was |is |has been )?(accepted|approved|signed)( \d[\d\/.]*)?$|^(they |he |she |customer |client |has |have )*(accepted|approved|signed) (the |our |my |this )?(quote|estimate)$/i;
  /* "Rang and got the job :)", "Mick said yes", "Yes, going ahead": what stands before and after the result is dropped. */
  const bareNote = s => s.replace(/[^\p{L}\d]+$/u, '').replace(/^(rang|called|spoke|texted|emailed|phoned|visited)( (him|her|them|back|again|today))* and /i, '').replace(/^yes (?=(going|go) ahead)/i, '').replace(/^(?!(nobody|noone|none|who|not|never|if|when)\b)\p{L}+ (?=said yes\b)/iu, '');
  const SOLD_NOTE = s0 => { const s = bareNote(s0); return QUOTE_YES.test(s) || soldNote(s); }, soldNote = s => (/^((quote|job|contract|customer|client|they|he|she|has) )*(accepted|approved|signed|won|sold|invoiced|completed|paid|done|done and paid|all paid|going ahead|went ahead|gone ahead)( (by phone|\d[\d\/.]*))?$/i.test(s) || INSTALLED.test(s) || /^((job|all|work|now) (is |was )?(done|completed?|finished)|((they|he|she|customer|client) )?said yes(?!.*\b(interest|think|maybe|consider|still|got it|receiv|read|seen|follow|confirm|let (me|us) know|decid|need|hear|remind|financ|principle|subject)\w*)|((we|i) )?((got|won) (the |this )?(job|work)|won it)(?=$| (and|on|in|from|at|start\w*|this|last|today|yesterday|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b| \d)|(got|gave|given|has|have) (us |me )?(the )?go ahead|((job|customer|client|they|he|she) )?(has |have |was )?cancell?ed|paid in full|(paid|took|taken|received|got) (a |the |their )?deposit|deposit (is |was )?(paid|received|taken|in$)|booked (in|for))\b/i.test(s)) && !/\?|\b(not|no|never|if|when|once|before|until|await\w*|wait\w*|pending|due|visit|survey|quote|inspection|site|measure|assess\w*|look|call|callback|chat|meeting|appointment|on hold|last (year|time|summer|winter)|in 20\d\d)\b/i.test(s);
  /* "Called 3/12 - went with someone else": each part of a note is read on its own. A change of mind anywhere cancels it. */
  const OVER = s => s.length < 200 && !/\b(but|changed (his|her|their|my)? ?mind|now wants?|now interested|again|re-?book\w*|re-?schedul\w*|replace\w*|wants?)\b/i.test(s) && s.split(/\s+[-–—|]\s*|[;,.]\s+|\s\/\s/).map(x => x.trim().replace(/[.!]+$/, '')).some(x => (GONE.test(x) && (/\banother (quote|company|contractor|installer)\b/i.test(x) || !/\b\d+(\.\d+)? ?kw\b|\b(system|unit|quote|grille|finance|colou?r|brand|model|size)s?\b/i.test(x))) || (SOLD_NOTE(x) && !(/said yes/i.test(x) && /\b(confirm|let (me|us) know|decid|need|hear|remind|financ|follow|think|maybe|subject)/i.test(s)) && !/\b(last|previous|other|old) (job|unit|system)\b/i.test(x)));
  const W = "(call|contact|text|email|messag\\w*|phone|ring)\\w*", LATER_OK = "(?!\\w* (before|after|until|till|between|during|on|at|if|too)\\b)";
  const OPT_OUT = new RegExp(`\\b(told|asked|said|says|wants?) (us |me )?(not to|to not) ${W}${LATER_OK}|\\b(does not|do not|did not|doesn['’]?t|don['’]?t|didn['’]?t) (want|wish) (to be (contacted|called|texted|emailed|messaged|phoned|rung)|(us|me) (to )?${W}|(any )?(more |further )?(contact|calls|texts|messages))\\b${LATER_OK}|\\bno longer wants? (to be (contacted|called)|contact|calls)\\b|\\bno (calls?|texts?|emails?|contact) (or|and) (calls?|texts?|emails?|contact)\\b${LATER_OK}`, 'i');
  const HOLD_COL = /\b(do not|don'?t|no) (call|contact|text|email|mail|message|phone)|\bdnc\b|\bopt(ed)? ?out|unsubscribed/i, OK_COL = /\bopt(ed)? ?in\b|\bconsent|\bsubscribed\b|\b(ok|okay|can|may|permission|accepts?|allows?|wants?|receives?) (we |to |receive |marketing )*(call|contact|text|sms|email|message|marketing)/i;
  const NAY = /^(|n|no|false|0|-+|n\/a|none|null|unchecked)$/i, AYE = /^(|y|yes|true|1|x|✓|✔|ok|okay|checked|subscribed|opted in|granted|given|any|all|both|text|sms|email|phone|call)$|^yes\b|^\d{1,4}[\/. ]\d{1,2}[\/. ]\d{1,4}/i;
  /* A result said about the job, not "won't be home" or "dead compressor". */
  const SAID = /(^|[,.;:\/-] ?)((job|quote|they|he|she|customer|client) )?(was |has |have )?(sold|won|lost|accepted|approved|declined|rejected|refused|signed|booked|cancell?ed|closed|paid|no sale|not (sold|interested)|going with|went with|chose|hired|said no|no thanks|too (high|expensive|much))\b(?!['’])/i;
  const HOLD_NAME = /\bdo not\b|\bdon'?t use\b|^(the )?estate of\b|\bblack ?list/i, AGREED = /^(date |(the )?(quote|estimate|proposal|job|customer|client|order) )?(did it go ahead|went ahead|job won|ordered|proceeded|accepted|approved|won|sold|purchased|awarded|converted( to (an? )?(job|invoice|order|work ?order|sale))?|signed|booked)( (on|date|at)| ?\(?y ?\/ ?n\)?)? ?\??$/i,
    FINISHED = /^order placed( (on|date))? ?\??$|^(date )?(installed|completed|finished|invoiced|paid)( (date|on))? ?\??$|^install(ation)?( (date|booked))?$|^(job booked|booked in|booked for|booked in for) ?\??$|^deposit( (paid|taken|rec'?d|received))? ?\?$|^deposit (paid|taken|rec'?d|received)$|^(fitted|fitting)( (date|on))? ?\??$|^(signed contract|contract signed) ?\??$|^invoice (no\.?|number|#|sent|date)$/i,
    REFUSED = /^(date )?(lost|declined|rejected|denied|dismissed|refused|not sold|cancell?ed)( (on|date|at)| ?\(?y ?\/ ?n\)?)? ?\??$/i, WHYLOST = /^(lost|loss|decline[d]?|rejection) reason$|^reason (for )?(lost|loss|declin\w*)$|^lost to$/i,
    EITHER = /^(won ?\/ ?lost|win ?\/ ?loss|w ?\/ ?l|results?|(customer |client |final )?(decision|disposition|outcome)|(pipeline |sales )?stage|y(es)? ?\/ ?no?)$/i, NOTES = /note|memo|comment|remark/i;
  /* Why nobody in this row gets a message, or ''. In a "do not contact" column anything but a clear no holds. */
  function holdWhy(r, head, client) {
    for (let i = 0; i < r.length; i++) {
      const c = flat(r[i]), h = flat(head[i]); if (!c || (c === flat(client) && /^stop$/i.test(c))) continue;
      if ((HOLD.test(c) || OPT_OUT.test(c)) && !/\btext(s|ing)? (only|first|instead|is (fine|ok|best))|\b(only|prefers?) texts?\b/i.test(c)) return c;
      if ((HOLD_COL.test(h) && !NAY.test(c)) || (!HOLD_COL.test(h) && OK_COL.test(h) && !AYE.test(c))) return h + ': ' + c;
    }
    return HOLD_NAME.test(flat(client)) ? flat(client) : '';
  }
  /* A hand-made sheet often says it in a yes/no column. */
  const RESULT = /^(went ahead|proceed(ing|ed)?|job won|ordered|confirmed|(got|get|won|won the|got the|get the) (it|job|work)|go ahead|going ahead|did (we|they|i) (win|get) (it)?|won ?\/ ?lost|win ?\/ ?loss|w ?\/ ?l|results?|decision|disposition|y(es)? ?\/ ?no?|((job|customer|client|quote) )?(won|sold|accepted|approved|booked|closed|signed|converted|successful)\??( ?\(?y(es)? ?\/ ?no?\)?)?) ?\??$/i;
  /* Headings shops use in their own sheets that hold no word for money: "Quote ex GST", "Quote £", "Gross", "Net". */
  const PLAIN = /^((quote|estimate|proposal|job) )?\(?(ex(cl\w*)?\.?|before) ?(tax|gst|vat|hst)\)?$|^((quote|estimate|total|price|proposal|bid) ?)?\(?[£$€]\)?$|^(gross|sum)$|^net$/i, INC = /^((quote|estimate|proposal|job) )?\(?(inc(l\w*)?\.?|with) ?(tax|gst|vat|hst)\)?$/i;
  const FIELDS = {
    /* A text needs the mobile, so "Customer Mobile" and "Mobile" go before "Customer Phone". */
    phone: [/^(client|cust(omer)?|homeowner|contact)('?s)? (mobile|mob|cell)\b/i, /^(mobile|cell)( ?phone)?( ?(no\.?|number|#))?$/i, /^(job|site|billing|primary|main) contact.*(mobile|\bmob\b|\bcell)/i, /^(client|cust(omer)?|homeowner|contact|name|job contact).*(mobile|cell|phone|tel)/i, /mobile|\bmob\b|\bcell\b/i, /phone|^tel/i, /^contact ?(#|no\.?|numbers?)$/i],
    email: [/^(client|cust(omer)?|homeowner|contact|name).*e-?mail/i, /^e-?mail( address)?$/i, /e-?mail/i],
    cur: [/^(currency|ccy)( code)?$/i],
    status: [/^option status$/i, /^(quote |estimate )?outcome$/i, /^approval status$/i, /^(quote |estimate )?status$/i, /^(pipeline |sales |deal |quote |estimate |opportunity |lead |job )?stage$/i, /outcome/i, /^(?!.*(e-?mail|payment|invoice|work|sms|text|client|customer|contact)).*status/i, /^(?!.*(e-?mail|payment|invoice|sms|text|client|customer|contact)).*status/i, RESULT, /^where.{0,12}\b(at|up to)\??$|^(current )?(situation|progress|state of play)$/i],
    total: [/^(grand |quote |estimate )?(total|amount|price|quoted?|estimated?) ?\(?inc(l\w*)?\.?\)?$/i, /^(grand |quote |estimate )?(total|amount|price)s? ?\(?(with|w\/|incl\w*\.?|inc\.?|after|\+) ?(sales )?(tax|gst|vat|hst)\)?$/i, /^((quote|est\.?|estimate|total|job|proposal|bid|contract|sale) )?(amt\.?|\$)$/i, INC, /^(quote |estimate |proposal |grand )?total( amount| price| value)?( ?\(.*\))?$/i, /^((quote|estimate|proposal) )?(amount|value|price)( ?\(.*\))?$/i, /^(amount |total |price )?quoted( amount| total| price)?$/i, AMOUNT, /^gross$/i, PLAIN, /^(total |your )?investment$/i, /^numbers$/i, /^sub-?total/i],
    sent: [/^sent( date| on| at)?$/i, /\bsent\b/i, /^(quote |estimate |transaction )?date$/i, /^(date )?(quoted|estimated|presented)( on| date| at)?$/i, /^timestamp$/i, /created|issued|drafted|^opened( (at|on))?$/i, /date/i, /^when\??$/i],
    client: [/^(client|customer|kunde|cliente)( (full |display |company )?name)?$/i, /^(clientname|customername)$/i, /^(client |customer |contact )?first ?name$/i, /^(bill(ing)?|sold) to( name)?$/i, /^(full |display |company |contact |account |lead |homeowner )?name$/i, /^(?!.*last ?name).*(client|customer)/i, /^who( for)?\??$/i, /^(to|contact ?name)$/i, /company|contact|homeowner|account|\blead\b/i],
    num: [/^(quote|estimate|est\.?|proposal)? ?(#|no\.?|num(ber)?|id)$/i, /(quote|estimate|proposal).*(#|no\.?$|number|id$)/i, /^(quote|estimate|our) ref(erence)?\.?$|^ref(erence)?\.? (no\.?|number|#)$/i],
    title: [/^(job |quote |estimate |project )?(title|name|description)$/i, /title|description|service|project|job/i],
    jobno: [/^(job|project|work ?order)( ?(#|no\.?|num(ber)?|id))$/i]
  };
  /* A heading typed on two lines in Excel is one heading. */
  const oneLine = h => (h || []).map(c => norm(c).replace(/\s+/g, ' '));
  function guess(head) {
    head = oneLine(head);
    const map = {}, used = new Set();
    for (const f of ['phone', 'email', 'cur', 'status', 'total', 'sent', 'client', 'num', 'jobno', 'title']) {
      map[f] = -1;
      for (const re of FIELDS[f]) {
        const i = head.findIndex((h, k) => h && !used.has(k) && re.test(h) && !(f === 'sent' && NOT_DATE.test(h)) && !(f === 'client' && NOT_NAME.test(h) && !/^homeowner$/i.test(h)) && !(f === 'title' && NOT_TITLE.test(h)) && !(/^(phone|email)$/.test(f) && !THEIRS(h)));
        if (i > -1) { map[f] = i; used.add(i); break; }
      }
    }
    return map;
  }
  function findHeader(rows) {
    let best = 0, top = -1, map = null;
    rows.slice(0, 25).forEach((r, i) => {
      if (r.filter(Boolean).length < 2) return;
      const m = guess(r), s = Object.entries(m).filter(([f]) => f !== 'phone' && f !== 'email' && f !== 'jobno').map(e => e[1]).filter(v => v > -1).length + (m.total > -1 ? 1 : 0) - r.filter(c => /^[\d$€£.,()\/ -]+$/.test(c)).length;
      if (s > top) { top = s; best = i; map = m; }
    });
    return { index: best, map: map || guess(rows[0] || []) };
  }

  function moneyStyle(vals) {
    let dot = 0, comma = 0;
    for (const v of vals) {
      const x = v.replace(/[^\d.,]/g, '');
      if (/\..*,\d+$/.test(x) || /^\d+,\d{1,2}$/.test(x) || /^\d{1,3}(\.\d{3})+$/.test(x)) comma++;
      else if (/,.*\.\d+$/.test(x) || /^\d+\.\d{1,2}$/.test(x) || /^\d{1,3}(,\d{3})+$/.test(x)) dot++;
    }
    return comma > dot ? ',' : '.';
  }
  const CUR = '(?:[A-Za-z]{0,3}[$€£₹]|[A-Za-z]{3}|Rs\\.?|kr\\.?)?';
  const ONE = new RegExp('^(\\()?\\s*([-−])?\\s*' + CUR + "\\s*([-−])?\\s*(\\d[\\d.,' ]*|[.,]\\d+)\\s*(k)?\\s*" + CUR + '\\s*([-−])?\\s*\\)?$', 'i');
  /* "$3,850 + GST" is one price with a word about tax after it. */
  const TAX_TAIL = /\s*\(?(\+|plus|ex(cl\w*)?\.?|before|inc(l\w*)?\.?|with) ?(the )?(gst|vat|hst|pst|tax)\.?\)?$/i, NO_TAX = /(\+|plus|\bex(cl\w*)?\.?|before) ?(the )?(gst|vat|hst|pst|tax)\.?\)?$/i;
  /* One clean number or nothing: "$8,450 or $9,200" must never become a number. */
  function money(v, dec) {
    const m = norm(v).replace(TAX_TAIL, '').replace(/\s+/g, ' ').slice(0, 60).match(ONE); if (!m) return null;
    let x = m[4].replace(/[' ]/g, '');
    x = dec === ',' ? x.replace(/\./g, '').replace(',', '.') : x.replace(/,/g, '');
    const n = Number(x); if (!Number.isFinite(n)) return null;
    return (m[1] || m[2] || m[3] || m[6] ? -n : n) * (m[5] ? 1000 : 1);
  }

  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const DMY = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})(?!\d)/;
  function dateStyle(vals) {
    let d = 0, m = 0, seen = 0, dots = 0;
    for (const v of vals) { const x = v.match(DMY); if (!x) continue; seen++; if (+x[1] > 12) d++; if (+x[2] > 12) m++; if (v[x[1].length] === '.') dots++; }
    if (!seen) return { style: 'none' };
    if (d && m) return { style: d >= m ? 'dmy' : 'mdy', mixed: true };
    if (d) return { style: 'dmy' }; if (m) return { style: 'mdy' };
    if (dots === seen) return { style: 'dmy' };
    return { style: null };
  }
  const mk = (y, m, d) => { if (y < 100) y += 2000; const t = Date.UTC(y, m - 1, d), x = new Date(t); return y > 1990 && y < 2100 && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? t : null; };
  function date(v, style) {
    v = norm(v); let x;
    if (!v) return null;
    if ((x = v.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) return mk(+x[1], +x[2], +x[3]);
    if ((x = v.match(DMY))) return style === 'dmy' ? mk(+x[3], +x[2], +x[1]) : mk(+x[3], +x[1], +x[2]);
    if (/^\d{5}(\.\d+)?$/.test(v) && +v > 32000 && +v < 73000) return Date.UTC(1899, 11, 30) + Math.floor(+v) * 864e5;
    v = v.replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*[,.]?\s+/i, '');
    if ((x = v.match(/^([a-z]{3})[a-z]*\.?[ -]+(\d{1,2})(?:st|nd|rd|th)?,?[ -]+(\d{4}|\d{2})/i)) && MON[x[1].toLowerCase()]) return mk(+x[3], MON[x[1].toLowerCase()], +x[2]);
    if ((x = v.match(/^(\d{1,2})(?:st|nd|rd|th)?[ -]+([a-z]{3})[a-z]*\.?,?[ -]+(\d{4}|\d{2})/i)) && MON[x[2].toLowerCase()]) return mk(+x[3], MON[x[2].toLowerCase()], +x[1]);
    return null;
  }

  function bucket(s) {
    s = norm(s).toLowerCase().replace(/[’`]/g, "'");
    if (!s) return 'unknown';
    if (/\bhad it done\b|\bdone by (a |an)?(mate|other|someone|somebody|friend)|\b(gave|given) up\b|\busing (a |his |her |their )?mate\b/.test(s)) return 'lost';
    if (/(went|gone|going|go) with (?!us\b)|\bhired (?!us\b)|(chose|picked|using|used) (another|someone|some one|other|a competitor|competitor)|someone else|another (company|contractor|installer)|competitor|\bdeceased\b|no thanks|\bsaid no\b|\btoo (high|expensive|much|dear|pricey)\b|not interested|\bno (more|further) (contact|follow|call|action)|\belsewhere\b|\b(accepted|took|chose|approved) (an)?other\b|sold (the |their |his |her )?(house|home|property)/.test(s)) return 'lost';
    if (/^((quote|estimate|proposal) )?(provided|given|submitted)$|(for|awaiting|pending) sign.?off$/.test(s) || /^(quote|estimate|proposal)$/.test(s) || (/clos/.test(s) && /expir/.test(s))) return 'open';
    if (/(financ\w*|insurance|loan|credit|permit)( \w+)? (approv|accept)|^(approved|accepted) (for|by) (financ|insurance|loan|credit)/.test(s)) return 'unknown';
    /* The job was sold and is waiting for something else. */
    if (!/approv|accept|\bsold\b|\bwon\b|signed|booked/.test(s) && (/\b(pending|await\w*|waiting|outstanding|ready|needs?|scheduled?)\b.*\b(install\w*|payments?|parts?|equipment|permits?|schedul\w*|crew|balance|materials?|delivery|deposit)\b|\bcollections?\b/.test(s) || /^(work|job|unit|equipment)\b.*(deliver|done|finish|install)/.test(s))) return 'unknown';
    if (/(to be|yet to be|needs?|ready to|waiting to|to) (be )?(sent|send)\b/.test(s)) return 'skip';
    if (!/\bsent\b|approv|accept|\bsold\b|\bwon\b/.test(s) && /pricing|new (request|lead)|(quote|estimate) (is |was )?(request|need)|request(ed|ing)? (a )?(quote|estimate)|needs? (a )?(quote|estimate)|site (visit|survey)|inspection|to be (quoted|priced|estimated|scheduled)/.test(s)) return 'unknown';
    if (/^(approved|accepted|sold|won|signed|booked|converted)\b(?!'| ?\?)/.test(s) && !/cancel|\blost\b|declin|reject|void|refus|withdr|abandon|dismiss/.test(s)) return 'won';
    if (/\b(approved|accepted|sold|won|signed|booked|scheduled)\b.*\b(deposit|parts|permit|material|install|equipment)/.test(s) && !/\b(not|never|un\w+)\b|cancel|\blost\b|declin/.test(s)) return 'won';
    if (/unscheduled|\bin progress\b|^(client|customer) approval$/.test(s)) return 'unknown';
    if (!/cancel|\blost\b|declin|reject|void|refus|draft|not sent/.test(s) && /\bun(approved|signed|sold|accepted|booked|confirmed|decided)|(approval|acceptance|signature|decision|confirmation) (is )?(pending|needed|requir|request|outstanding)|(pending|await\w*|needs?|needing|waiting (for|on)|for|to) (\w+ ){0,2}(approval|approve|acceptance|accept|signature|sign|decision|decide)\b/.test(s)) return 'open';
    if (/draft|not sent|unsent/.test(s)) return 'skip';
    if (!/\blost\b|^(closed|dead|declin|cancel|archiv|reject|void)/.test(s) && /not yet|not \w+ yet|\bno (response|reply|answer)|(\bnot|\bnever|n't)( been| yet)? (answer|respon|repl|view|open|seen|read|sign|decid|heard)|unanswered/.test(s)) return 'open';
    if (/lost|declin|reject|cancel|archiv|void|unsuccess|dismiss|withdr|abandon|no longer|disapprov|dead|won'?t|\bno[ -](sale|go|deal)|refus|passed|(\bnot|\bnever|didn'?t)( been| be)? (approv|accept|sold|sell|won|win|book|interest|proceed|go|mov|hir|convert|buy|want|need|tak)/.test(s)) return 'lost';
    if (/\bnot\b|\bnever\b|n't\b|incomplete|inactive/.test(s)) return 'unknown';
    if (/\b(went|going|go|gone) ahead\b|\bsaid yes\b|^agreed\b|\border (placed|received)\b|\b(po|purchase order) (received|placed|in)\b/.test(s) && !/\?|\b(if|when|once|may|might|hop\w+|maybe|pending|await\w*|wait\w*|should|could|before|until|no|not|never)\b|n't\b/.test(s)) return 'won';
    if (/follow.?up|(quote|estimate|proposal|bid) (was |has been )?(sent|e-?mailed|delivered)/.test(s) && !/approv|accept|convert|\bwon\b|\bsold\b|\binvoiced?\b|\bpaid|\bsigned|\bbooked/.test(s)) return 'open';
    if (/^(yes please|gagn[eé])$|\b(going|went|gone) with us\b|^verbal(ly)? (yes|ok(ay)?|accept(ed|ance)?|agreed)$/.test(s)) return 'won';
    if (/^(re-?)?issued( to (the )?(client|customer))?$/.test(s)) return 'open';
    if (/^(nope|perdu)$|\b(another|different|other) (direction|way|route)\b|^(called|rang|phoned|spoke|sent|e-?mailed|texted|quoted|messaged|followed up)( back| again| him| her| them)?\s*[-–—,:;/]\s*(no|nope|nah)$/.test(s)) return 'lost';
    if (!/\b(paid|sold|won|deposit)\b/.test(s) && /\b(to|will|should|could|might|may|can|hop\w+|wait\w*|await\w*|once|if|when|until|before)\b.*\b(signed?|accept(ed)?|book(ed)?|approved?)\b/.test(s) && !/^(signed|accepted|approved|booked)|\b(cancel|lost|declin|reject)/.test(s)) return 'open';
    if (/\b(accepted|sold|won|signed|booked)\b/.test(s) && !/\?|\b(if|when|once|may|might|before|until|no|not|never|visit|survey|quote|inspection|site|measure|look|call|callback|chat|meeting|appointment)\b|n't\b/.test(s)) return 'won';
    if (/^(interested|(will |to |still |needs? to )(decid\w*|think\w*|talk\w*|speak\w*|check|discuss\w*)|spoke|talking|comparing|tb[cad]|lm|en attente|discussing|shopping around|(will|to|gonna|going to) (let (us|me) know|get back|come back))\b/.test(s)) return 'open';
    if (/^(maybe|perhaps|undecided|deciding|considering|think\w*|chas(ing|ed?)|chase up|ring back|call ?back|rang|called|left (a )?(msg|message|vm|voicemail)|vm|no answer|hot|warm|likely|possible)\b/.test(s)) return 'open';
    if (/^(await|pending|waiting|unapprov|unsign|unsold|unaccept)|await|approval (pending|request|requir)|needs? approval|for approval|to be /.test(s)) return 'open';
    if (/approv|accept|convert|\bwon\b|\bsold\b|\binvoiced?\b|closed|\bpaid|\bsigned|booked/.test(s)) return 'won';
    if (/pending|\bsent\b|open|view|change|request|follow|negotiat|present|deliver|expired|waiting|quoted|e-?mailed|active|outstanding/.test(s)) return 'open';
    return 'unknown';
  }

  const SYM = [['€', 'EUR'], ['£', 'GBP'], ['A$', 'AUD'], ['AU$', 'AUD'], ['C$', 'CAD'], ['CA$', 'CAD'], ['NZ$', 'NZD'], ['US$', 'USD'], ['₹', 'INR'], ['R$', 'BRL']];
  function currencies(vals) {
    const f = new Set();
    for (const v of vals) {
      const code = v.match(/\b(USD|AUD|CAD|NZD|GBP|EUR|INR|ZAR|SGD|AED|CHF|SEK|NOK|DKK|BRL|MXN)\b/i);
      if (code) { f.add(code[1].toUpperCase()); continue; }
      const p = SYM.filter(([s]) => v.includes(s)).sort((a, b) => b[0].length - a[0].length)[0];
      if (p) f.add(p[1]); else if (v.includes('$')) f.add('$');
    }
    return [...f];
  }

  /* "Total" and "Total Sent" are labels. "Total Comfort Homes" is a customer. */
  const sumLabel = c => !c || /^totals?:?$|\btotal:?$/i.test(c) || (/^total /i.test(c) && bucket(c.replace(/^total /i, '')) !== 'unknown');
  /* opts: {map, buckets, dateStyle, today(UTC midnight ms), headerIndex} */
  function analyse(rows, opts = {}) {
    const h = opts.headerIndex != null ? { index: opts.headerIndex, map: guess(rows[opts.headerIndex]) } : findHeader(rows);
    const head = oneLine(rows[h.index]), map = Object.assign({}, h.map, opts.map || {});
    const body = rows.slice(h.index + 1);
    /* A column headed only "Quote" or "Estimate" is the amount when its cells look like money. Plain numbers count when nearly all are round, as prices are and quote numbers are not. */
    const quoteCol = () => {
      const i = head.findIndex((x, k) => /^(quote|estimate|proposal|bid|job)$/i.test(x) && !Object.values(map).includes(k)), v = i < 0 ? [] : body.map(r => norm(r[i])).filter(Boolean);
      const plain = v.filter(x => /^[\d,]+(\.\d+)?$/.test(x)), n = plain.map(x => +x.replace(/,/g, '')), costs = map.total > -1 && head.some(x => /^(job |my |our )?costs?$/i.test(x));
      const priced = plain.length >= v.length * .6 && (Math.max(...n) - Math.min(...n) > n.length * 10 && (costs || n.filter(x => x % 5 === 0).length >= n.length * .8));
      return v.length && (priced || v.filter(x => /[$€£₹]|\d[.,]\d{2}$|\d,\d{3}/.test(x)).length >= v.length * .6) ? i : -1;
    };
    if ((map.total < 0 || /^(net|gross|sum)$/i.test(head[map.total])) && !(opts.map && 'total' in opts.map)) { const i = quoteCol(); if (i > -1) map.total = i; }
    if (map.total < 0 && !(opts.map && 'total' in opts.map)) {
      const free = k => head[k] && !Object.values(map).includes(k), nums = k => body.map(r => money(r[k], '.')), full = k => { const v = body.filter(r => norm(r[k])).length; return v > 0 && nums(k).filter(n => n > 0).length >= v * .6; }, pick = re => head.findIndex((x, k) => free(k) && re.test(x) && full(k));
      map.total = pick(/^((quote|estimate|sell|sale|job) )?[$£€]? ?\(?inc(l\w*)?\.?( ?(gst|vat|tax|hst))?\)?( ?[$£€])?$/i);
      if (map.total < 0) map.total = pick(/^((quote|estimate|sell|sale|job) )?[$£€]? ?\(?(ex|inc)(l\w*)?\.?( ?(gst|vat|tax|hst))?\)?( ?[$£€])?$|^(sell|sale|sales|selling|retail|rrp|tender|revenue|contract|sold for|to customer|customer pays|charge( ?out)?|cost to customer|how much|figure|worth|\${2,3})\??$/i);
      if (map.total < 0) { const COST = '^((total|job|quoted?|estimated?|installed) )?costs?( quoted| of job)?', c = [COST + ' ?\\(?(inc(l\\w*)?\\.?|with) ?(gst|vat|tax)\\)?$', COST + '( ?\\(?([£$€]|ex(cl\\w*)?\\.? ?(gst|vat|tax))\\)?)?\\??$'].reduce((a, x) => a > -1 ? a : pick(new RegExp(x, 'i')), -1), v = c < 0 ? [] : nums(c);
        /* A bigger sum beside "Cost" is the price, so "Cost" is what the shop pays. Then the owner picks. */
        if (c > -1 && !head.some((x, k) => k !== c && free(k) && !/#|\bno\.?$|number|\bid$|zip|post ?code|\bref|model|phone|\bph\b|mob|cell|tel|date|year|btu|sq/i.test(x) && full(k) && nums(k).filter((n, i) => n > v[i] && v[i] > 0).length >= v.filter(n => n > 0).length * .8) && !head.some(x => /sell|margin|markup|profit|\bgp\b/i.test(x))) map.total = c; }
    }
    /* Trust the cells more than the header. A column of dates is not an amount, and a column of phone numbers is a phone. */
    const cells = i => body.map(r => norm(r[i])).filter(Boolean), most = (i, ok) => { const v = cells(i); return v.length > 0 && v.filter(ok).length >= v.length * .5; }, isDate = x => !/^[\d.,$€£ ]+$/.test(x) && (date(x, 'mdy') !== null || date(x, 'dmy') !== null);
    /* "Inc GST" with Yes and No in it is a question, not an amount. */
    if (map.total > -1 && !(opts.map && 'total' in opts.map) && most(map.total, x => /^(y|yes|n|no|x|true|false)$/i.test(x))) map.total = head.findIndex((x, k) => (AMOUNT.test(x) || PLAIN.test(x)) && !Object.values(map).includes(k) && most(k, c => /\d/.test(c))), map.total < 0 && (map.total = quoteCol());
    if (map.total > -1 && !(opts.map && 'total' in opts.map) && most(map.total, isDate)) { const was = map.total; map.total = -1; if (map.sent < 0) map.sent = was; map.total = head.findIndex((x, k) => (/amount|total|price|value|\$|amt/i.test(x) || PLAIN.test(x) || INC.test(x)) && !Object.values(map).includes(k) && !most(k, isDate) && most(k, c => /\d/.test(c))); if (map.total < 0) map.total = quoteCol(); }
    for (const [f, ok] of [['phone', x => /(\d[^\d@]{0,3}){8,}/.test(x)], ['email', x => /\S@\S+\.\w/.test(x)]]) if (map[f] < 0 && !(opts.map && f in opts.map)) map[f] = head.findIndex((x, k) => x && THEIRS(x) && k !== map.total && k !== map.sent && k !== map.client && k !== map.num && most(k, ok));
    /* "Name | Number": a bare "Number" full of phone numbers is the phone. */
    if (map.phone < 0 && map.num > -1 && !(opts.map && ('phone' in opts.map || 'num' in opts.map)) && /^(number|num|no\.?|#)$/i.test(head[map.num]) && cells(map.num).length && cells(map.num).filter(x => /^\+?[\d\s().\-]+$/.test(x) && (n => n >= 9 && n <= 15)(x.replace(/\D/g, '').length)).length >= cells(map.num).length * .6) { map.phone = map.num; map.num = -1; }
    /* "Sent?" with Y or N, "Sent by" and "Sent via" are not dates. */
    let sentYN = opts.map && 'sent' in opts.map ? head.findIndex((x, i) => i !== map.sent && /^((quote|estimate|proposal|bid) )?(sent|e-?mailed)( to (the )?(client|customer))?\??$/i.test(x) && cells(i).length > 0 && cells(i).every(c => /^(y|yes|n|no|x|true|false|✓|✔)$/i.test(c))) : -1;
    if (map.sent > -1 && !(opts.map && 'sent' in opts.map)) {
      const vals = i => body.map(r => norm(r[i])).filter(Boolean), dated = i => { const v = vals(i); return v.length > 0 && v.filter(x => date(x, 'mdy') !== null || date(x, 'dmy') !== null).length >= v.length * .5; };
      if (vals(map.sent).length && !dated(map.sent)) {
        const v = vals(map.sent), i = head.findIndex((x, k) => /date|\bsent\b|created|issued|quoted/i.test(x) && !NOT_DATE.test(x) && !Object.values(map).includes(k) && dated(k));
        if (/^((quote|estimate|proposal|bid) )?(sent|e-?mailed)( to (the )?(client|customer))?\??$/i.test(head[map.sent]) && v.every(x => /^(y|yes|n|no|x|true|false|✓|✔)$/i.test(x))) sentYN = map.sent;
        if (i > -1) map.sent = i; else if (sentYN > -1) map.sent = -1;
      }
    }
    /* A first name is joined only with the last name of the same person: "Contact First" with "Contact Last", not with a plain "Last". */
    const FN = /(^| )first( ?name)?$/i, SN = /(^| )last( ?name)?$|surname$/i, whose = x => x.toLowerCase().replace(/ ?((first|last)( ?name)?|surname)$/, '').trim(), firsts = head.map((x, i) => FN.test(x || '') ? i : -1).filter(i => i > -1), lasts = head.map((x, i) => SN.test(x || '') ? i : -1).filter(i => i > -1);
    const lastOf = i => { const j = lasts.find(k => whose(head[k]) === whose(head[i])); return j !== undefined ? j : firsts.length === 1 && lasts.length === 1 ? lasts[0] : -1; };
    if (map.client > -1 && !(opts.map && 'client' in opts.map) && FN.test(head[map.client]) && /contact/i.test(head[map.client])) { const i = firsts.find(k => /^((client|customer|homeowner) )?$/.test(whose(head[k]) ? whose(head[k]) + ' ' : '')); if (i !== undefined) map.client = i; }
    const lastCol = map.client > -1 && FN.test(head[map.client] || '') || map.client > -1 && /first ?name$/i.test(head[map.client] || '') ? (firsts.includes(map.client) ? lastOf(map.client) : head.findIndex(x => /last ?name|surname/i.test(x))) : -1;
    /* "Company" with "Contact First" and "Contact Last" beside it: the person is who the message greets, and the customer when there is no company. */
    const firstCol = lastCol > -1 ? -1 : firsts.find(i => i !== map.client && /^(client|customer|homeowner|((job|site|billing|primary|main) )?contact)?$/.test(whose(head[i]))) ?? -1, sureCol = firstCol > -1 ? lastOf(firstCol) : -1, person = r => sureCol > -1 ? norm(norm(r[firstCol]) + ' ' + norm(r[sureCol])) : '';
    const FIRM = /\b(pty|ltd|llc|inc|corp|co|group|company|build(ing|ers?)|homes|constructions?|propert(y|ies)|management|services?|solutions|trust|body corporate|strata|council|school|church|club|hotel|cafe|dental|medical|clinic|bakery|restaurant|centre|center)\b/i;
    const firmCol = lastCol > -1 ? head.findIndex(x => /company|business/i.test(x)) : -1;
    /* "Mobile" is empty and "Phone" is not: that is still the customer's number. */
    const tels = map.phone < 0 ? [] : head.map((x, i) => x && i !== map.phone && !Object.values(map).includes(i) && /phone|mobile|\bmob\b|\bcell\b|^tel/i.test(x) && THEIRS(x) ? i : -1).filter(i => i > -1), isTel = v => /(\d[^\d@]{0,3}){8,}/.test(v);
    const at = (r, f) => { let v = map[f] > -1 ? norm(r[map[f]]) : ''; if (f === 'phone' && tels.length && !isTel(v)) v = norm(r[tels.find(i => isTel(norm(r[i])))]) || v; return f === 'client' && lastCol > -1 ? norm(v + ' ' + norm(r[lastCol])) || (firmCol > -1 ? norm(r[firmCol]) : '') : f === 'client' ? v || person(r) : v; };
    /* The name in the greeting and the number must belong to one person. */
    const greet = r => { if (sureCol < 0) return ''; const own = map.client > -1 ? norm(r[map.client]) : ''; if (!own) return norm(r[firstCol]);
      const i = map.phone > -1 && isTel(norm(r[map.phone])) ? map.phone : tels.find(k => isTel(norm(r[k]))) ?? map.phone, t = i > -1 ? head[i] : '', theirs = /contact/i.test(head[firstCol]);
      if (/contact/i.test(t) && theirs) return norm(r[firstCol]); if (theirs && /^(client|cust|homeowner)/i.test(t)) return '';
      return /company|business|account/i.test(head[map.client]) || FIRM.test(own) ? norm(r[firstCol]) : ''; };
    const col = f => body.map(r => at(r, f)).filter(Boolean);
    /* QuickBooks can export every transaction type. Only the estimates are quotes. */
    const typeCol = head.findIndex(x => /^(transaction |txn )?type$/i.test(x)), isQ = v => /^(estimate|quote|quotation|proposal|bid)s?$/i.test(norm(v)), byType = typeCol > -1 && body.some(r => isQ(r[typeCol])) && body.some(r => /invoice|payment|receipt|credit|bill|expense|cheque|check|deposit|journal/i.test(r[typeCol] || ''));
    /* "12-Nov" and "3/12" carry no year. The quote is in the past, so the latest such day is meant. */
    let noYear = 0;
    { const NUM = /^(\d{1,2})[\/\-](\d{1,2})$/, WORD = /^(\d{1,2}(st|nd|rd|th)?[ \-]?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[ \-]?\d{1,2}(st|nd|rd|th)?)\.?$/i, i = map.sent, bare = v => { v = norm(v); return NUM.test(v) || WORD.test(v); };
      if (i > -1 && opts.today && cells(i).filter(v => bare(v) || isDate(v)).length >= cells(i).length * .6 && cells(i).some(bare)) {
        const now = new Date(opts.today).getUTCFullYear(), nums = cells(i).filter(v => NUM.test(v)).map(v => v.replace(/-/g, '/') + '/2024'), st = opts.dateStyle || dateStyle([...nums, ...cells(i).filter(v => !bare(v))]).style || opts.local || 'mdy';
        body.forEach((r, k) => { const v = norm(r[i]); if (!bare(v)) return;
          const full = y => NUM.test(v) ? v.replace(/-/g, '/') + '/' + y : v.replace(/\.$/, '').replace(/^(\d{1,2})(?:st|nd|rd|th)?[ -]*(?=(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))/i, '$1 ').replace(/^([a-z]+)-?(?=\d)/i, '$1 ') + ' ' + y;
          const t = [now, now - 1].find(y => { const d = date(full(y), st); return d !== null && d <= opts.today + 864e5; });
          if (t) { noYear++; body[k] = r.slice(); body[k][i] = full(t); } }); } }
    const dec = moneyStyle(col('total')), ds = dateStyle(col('sent'));
    const style = opts.dateStyle || ds.style || opts.local || 'mdy';
    const out = { head, headerIndex: h.index, map, quotes: [], statuses: [], unknown: { n: 0, sum: 0 },
      amountChoices: head.filter((x, i) => (AMOUNT.test(x) || PLAIN.test(x) || INC.test(x)) && i !== map.sent && !most(i, isDate)), statusChoices: head.filter(x => /status|\bstage\b|outcome/i.test(x) && !/date|e-?mail|sms|text|client|customer|contact/i.test(x)), blankOpen: 0, plusTax: 0, sameLines: { n: 0, sum: 0 }, soldJob: { n: 0, sum: 0 }, agreed: { n: 0, sum: 0 }, noYear, dateAsk: ds.style === null, dateMixed: !!ds.mixed, dateSlash: ds.style !== 'none', dateStyle: style, currencies: map.cur > -1 && col('cur').length ? [...new Set(col('cur').map(c => c.toUpperCase()))] : (c => c.length ? c : currencies([head[map.total] || '']))(currencies(col('total'))), word: head.some(x => /estimate/i.test(x)) && !head.some(x => /quote/i.test(x)) ? 'estimate' : 'quote',
      skipped: { noAmount: 0, zero: 0, totals: 0, duplicates: 0, lines: 0, options: 0, revisions: 0, unreadable: 0, blank: 0, badDate: 0, future: 0, excluded: 0, otherTypes: 0, sameJob: 0 }, rows: 0 };
    /* A "lost" copy beats an open copy of the same line. A declined option does not close the other options. */
    const alike = (a, b) => a.title === b.title || a.total === b.total, choose = (g, last) => last.bucket === 'open' ? g.find(q => q.bucket === 'lost' && alike(q, last) && (q.sent ?? -1) >= (last.sent ?? -1)) || last : last.bucket === 'lost' ? g.find(q => q.bucket === 'open' && !g.some(x => x.bucket === 'lost' && alike(x, q))) || last : last;
    /* "Update", "Latest" and "Where are we at" are notes too. "Called: done" and "Followed up: done" say the call was made, not the job. */
    const LIVE = /^(last |latest |status |job |current )?updates?$|^latest( news)?$|^progress$|situation|where.{0,12}\bat\b|where (are )?(we|they|things)/i, CHASE = /call|follow|f ?\/? ?u\b|chase|contact|attempt|touch|\bsent\b|\brang\b/i, DID = /^(all )?(done|completed?|finished)( ?\d[\d\/.-]*)?[.!]?$/i, SAYS = /\binterested\b|\bgo(ing)? ahead|^((customer|client)('s)? )?(said|says|response|reply|answer|decision|feedback)\??$/i;
    const priceCol = head.map((x, i) => /^install(ation)?$/i.test(x) && cells(i).length > 0 && cells(i).every(c => !isDate(c) && money(c, dec) !== null)), undated = c => c.replace(/^\d{1,2}[\/.-]\d{1,2}([\/.-]\d{2,4})?\s*[-–:]?\s*(?=\p{L})/u, ''), optCol = head.findIndex(x => /^option( ?(name|title|#|no\.?|number))?$/i.test(x)), st = new Map(), heldNames = new Map(), other = re => head.map((x, i) => re.test(flat(x)) && i !== map.status ? i : -1).filter(i => i > -1), agreed = other(AGREED), finished = other(FINISHED).filter(i => !priceCol[i]), refused = other(REFUSED), why = other(WHYLOST), either = other(EITHER), blankCols = Array.from({ length: Math.max(head.length, ...body.slice(0, 500).map(r => r.length)) }, (_, i) => i).filter(i => !head[i] && !Object.values(map).includes(i)), noteCols = [...other(NOTES), ...blankCols],
      /* A side column that may say the job is sold is shown on the card, whether or not it holds the person. */
      sideCols = head.map((x, i) => x && i === map.jobno && map.status < 0 && cells(i).length < body.length * .8 ? i : x && !Object.values(map).includes(i) && !NOTES.test(x) && !priceCol[i] && /deposit|install(?!er)|\bbooked|\bpaid\b|\binv(oiced?)?\b|contract|\bsigned|\border\b|\bp\.?o\b|position|finished|complet|\bdone\b|go(ing)? ahead|scheduled|job date|\bconfirmed\b|\bgot (it|job|the job)\b|\bwon\b|^sale\??$|^(customer |client |quote )?approved\b|\baccept(ed|ance)\b|\bconverted\b|\bawarded\b|\bpurchased\b|\bjob created\b|\bfitt(ed|ing)\b|^(start|work) date$/i.test(x) ? i : -1).filter(i => i > -1).filter(i => { const v = body.map(r => norm(r[i])).filter(Boolean); return v.length < 4 || new Set(v).size > 1; }), restCols = head.map((x, i) => x && !Object.values(map).includes(i) && !noteCols.includes(i) && !/status|\bstage\b|date|name|address|city|\btags?\b|type|\brep\b|sales|owner|tech|source|financ|loan|credit|permit|rebate|insur|warrant|\bfees?\b|terms|\bhoa\b|company|problem|issue|equipment|system|deposit|payment/i.test(x) ? i : -1).filter(i => i > -1), sayCols = head.map((x, i) => x && !Object.values(map).includes(i) && (NOTES.test(x) || /follow.?up|latest|update|next (step|action)|last (contact|call)|reason|where.{0,12}\bat\b|where (are )?(we|they|things)|\bprogress\b|\bstate\b of|situation/i.test(x)) && !/updated|modified/i.test(x) && !sideCols.includes(i) ? i : -1).filter(i => i > -1),
      logCols = head.map((x, i) => x && /^(\d(st|nd|rd|th)? ?)?(f ?\/? ?u|(phone |date )?calls?|(date )?called|rang|spoke( to)?|result of call|followed up|(e-?mail|text|sms) sent|chased?|contacted|attempt|touch|((customer|client)('s)? )?(response|reply|feedback|comments?)|customer said|rang back|(1st|2nd|3rd) contact)( ?(#|no\.?)? ?\d)?\??$/i.test(x) && !Object.values(map).includes(i) && !sideCols.includes(i) && !sayCols.includes(i) ? i : -1).filter(i => i > -1),
      /* The net under every rule above: a yes, or a written result, in a column we do not know is put on the card. */
      netCols = head.map((x, i) => x && !Object.values(map).includes(i) && ![...sideCols, ...sayCols, ...logCols, ...noteCols, ...finished, ...agreed, ...either].includes(i) ? i : -1).filter(i => i > -1),
      yesCols = netCols.filter(i => !/e-?mail|\bsms\b|text|sent|call|contact|financ|loan|credit|permit|rebate|warrant|member|consent|opt|market|tax|gst|vat|\bhoa\b|own(er|s)?\b|existing|repeat|vip|urgent|priority|survey|visit|view|open|seen|quote[ds]?\b|estimate|photo|access|parking|pet|dog|asbestos|scaffold|crane|power|wifi|check|bracket|gas|drain|pump|roof|attic|loft|ladder|parts?\b|stock|commercial|residential|new build|return/i.test(head[i]) && cells(i).length && cells(i).every(c => /^(y|yes|n|no|x|true|false|✓|✔|-)$/i.test(c)) && new Set(body.map(r => norm(r[i]).toLowerCase())).size > 1),
      tick = c => /^(y|yes|true|x|1|✓|✔)$/i.test(c) || date(c, style) !== null, done = c => tick(c) || /^(w|win|l|loss)$/i.test(c) || /^(won|lost)$/.test(bucket(c)),
      states = map.status > -1 ? body.map(r => norm(r[map.status]).toLowerCase()) : [], said = states.filter(Boolean),
      /* One line per quote, so a blank outcome is a quote nobody closed, not the second line of another one. */
      ownRows = map.num < 0 || (n => n.every(Boolean) && new Set(n).size === n.length)(body.map(r => norm(r[map.num]))),
      isResult = map.status > -1 && (RESULT.test(norm(head[map.status])) || ownRows && /^((quote|estimate|job) )?(outcome|result)s?$|^where.{0,12}\b(at|up to)\??$/i.test(norm(head[map.status])) || ownRows && said.length > 0 && said.length < states.length * .8 && !said.some(s => /\b(sent|draft\w*|await\w*|pending|open|viewed|emailed|delivered|submitted|unsent)\b/i.test(s)) || (said.length > 0 && said.every(s => /^(y|yes|n|no|true|false|x|won|lost|win|loss|w|l|sold|not sold|accepted|approved|booked|declined|rejected|✓|✔)$/.test(s)))), service8 = states.includes('quote'),
      /* Yes, no, a date or nothing. "No" may mean lost or only "not yet", so the owner decides. */
      boxes = said.includes('false') && body.every((r, i) => states[i] || !at(r, 'client')) && said.every(s => s === 'true' || s === 'false'),
      read = v => {
        const s = v.toLowerCase();
        /* A column of tick boxes: not ticked is not sold yet. */
        if (boxes && s === 'false') return /lost|declin|closed/i.test(head[map.status]) ? 'unknown' : 'open';
        if (service8 && /^(work order|completed?)$/.test(s)) return 'won';
        if (!isResult) return bucket(v);
        if (!s) return 'open';
        if (/^(y|yes|x|true|1|✓|✔|w|win)$/.test(s) || date(v, style) !== null) return /closed/i.test(head[map.status]) ? 'unknown' : 'won';
        if (/^(l|loss)$/.test(s)) return 'lost';
        if (/^(n|no|false|0)$/.test(s)) return /closed/i.test(head[map.status]) ? 'open' : 'unknown';
        return bucket(v);
      }, raw = [], everyone = i => { const o = body.filter(r => at(r, 'client') && map.status > -1 && read(at(r, 'status')) === 'open'); return o.length < 3 || o.filter(r => !NAY.test(norm(r[i]))).length < o.length * .8 || /^deposit|^paid/i.test(head[i]); }, finCols = finished.filter(everyone), okCols = agreed.filter(i => !/^approved\??$/i.test(head[i]) || everyone(i)); let group = '';
    const free = head.map((x, i) => x && !Object.values(map).includes(i) ? i : -1).filter(i => i > -1), liveCols = free.filter(i => LIVE.test(head[i])), asks = free.filter(i => SAYS.test(head[i]));
    for (const r of body) {
      const full = r.filter(Boolean);
      if (full.length === 1 && r[0] && !/^((grand |sub-? ?)?totals?|sum)( for .*)?:?$/i.test(r[0])) { group = r[0]; continue; }
      if (byType && norm(r[typeCol]) && !isQ(r[typeCol])) { out.skipped.otherTypes++; continue; }
      const sentRaw = at(r, 'sent'), hold = holdWhy(r, head, at(r, 'client')).slice(0, 60);
      if (hold && at(r, 'client')) heldNames.set(at(r, 'client').toLowerCase(), hold);
      if (date(sentRaw, style) === null && r.some(c => /^((grand |sub-? ?)?totals?|sum)( for .*)?:?$/i.test(c))) { out.skipped.totals++; continue; }
      if (!at(r, 'num') && sumLabel(at(r, 'client')) && date(sentRaw, style) === null && r.some(c => c.length < 60 && /^total\b|\btotal:?$/i.test(c))) { out.skipped.totals++; continue; }
      out.rows++;
      /* An amount with nothing else in the row, or with only a word like "Sold", is a hand-made sum. */
      if (map.client > -1 && (map.sent > -1 || map.status > -1) && !sentRaw && !at(r, 'num') && !at(r, 'phone') && r.every((c, i) => !c || i === map.total || i === map.client || money(c, dec) !== null) && /^(|(sub-?|grand )?totals?|quoted|sold|won|lost|open|pending|closed|declined|outstanding|sum|average|avg)( (quotes?|jobs?|total|amount))?:?$/i.test(at(r, 'client')) && money(at(r, 'total'), dec) !== null) { out.rows--; out.skipped.totals++; continue; }
      if (!at(r, 'client') && !at(r, 'num') && map.client > -1 && r.some(c => /^((sub-?|grand )?totals?|quoted|sold|won|lost|open|pending|outstanding|sum)( (quotes?|jobs?|total|amount))?:?$/i.test(c)) && date(sentRaw, style) === null && !raw.some(q => q.cont)) { const only = r.filter(Boolean).every((c, i) => money(c, dec) !== null || /^(true|false)$/i.test(c) || /^[a-z -]+:?$/i.test(c)); if (only && r.filter(Boolean).length <= 3) { out.rows--; out.skipped.totals++; continue; } }
      const total = money(at(r, 'total'), dec);
      if (total !== null && NO_TAX.test(at(r, 'total'))) out.plusTax++;
      if (total === null) { out.skipped.noAmount++; if (at(r, 'total')) out.skipped.unreadable++; else if (at(r, 'num') || (at(r, 'status') && !(boxes && !at(r, 'client')))) { if (bucket(at(r, 'status')) !== 'skip') out.skipped.blank++; } continue; }
      /* A negative row under the same number is a discount or credit on that quote. */
      const prev = raw[raw.length - 1], sameNo = at(r, 'num') && prev && prev.num.toLowerCase() === at(r, 'num').toLowerCase();
      if (total === 0 || (total < 0 && !sameNo)) { out.skipped.zero++; continue; }
      const status = map.status > -1 ? at(r, 'status') : '';
      const key = status || '(blank)';
      let b = map.status > -1 ? (opts.buckets && Object.prototype.hasOwnProperty.call(opts.buckets, key.toLowerCase()) && opts.buckets[key.toLowerCase()]) || read(status) : 'open';
      if (sentYN > -1 && /^(n|no|false)$/i.test(norm(r[sentYN])) && b === 'open') b = 'skip';
      if (isResult && !status && b === 'open') out.blankOpen++;
      let sent = date(sentRaw, style);
      if (sentRaw && sent === null) out.skipped.badDate++;
      let age = sent === null ? null : Math.round((opts.today - sent) / 864e5);
      /* A UTC timestamp from this evening can already say tomorrow. */
      if (age === -1) { age = 0; sent = opts.today; }
      if (age !== null && age < 0) { out.skipped.future++; age = null; sent = null; }
      const num = at(r, 'num');
      let client = at(r, 'client') || group;
      const last = raw[raw.length - 1], no = refused.some(i => done(norm(r[i]))) || why.some(i => !NAY.test(norm(r[i]))), visit = i => { const d = /booked/i.test(head[i]) ? date(norm(r[i]), style) : null; return d !== null && sent !== null && d <= sent; }, yes = no || restCols.some(i => { const c = norm(r[i]); return c.length < 60 && SAID.test(c) && /^(won|lost)$/.test(bucket(c)); }) || finCols.some(i => !(/^install|^booked/i.test(head[i]) && !done(norm(r[i])) && (!/\d/.test(norm(r[i])) || /\b(before|by|after|around|within|prefers?|wants?|ideally|weeks?|wks?|months?|asap)\b/i.test(norm(r[i])))) && !NAY.test(norm(r[i])) && !/^[^\w]*0+([.,]0+)?$|^(tb[acd]|not?\b|pending|await|waiting|unpaid|due|owing|required?|needed|requested|\?)/i.test(norm(r[i]))) || [...noteCols, ...logCols, ...liveCols].some(i => OVER(undated(norm(r[i]))) && !(logCols.includes(i) && CHASE.test(head[i]) && DID.test(norm(r[i])))) || asks.some(i => /^((is |are )?(still|customer|client|they|he|she) )?(still )?interested( in (the )?(quote|job|work|going ahead|proceeding))?\??( ?\(?y(es)? ?\/ ?no?\)?)? ?\??$/i.test(head[i]) && /^(n|no|nope)[.!]?$/i.test(norm(r[i]))) || [...okCols, ...either].some(i => done(norm(r[i])) && !visit(i)), note = [...new Set([...sideCols.filter(i => !NAY.test(norm(r[i])) && !/^\W*0+([.,]0+)?$/.test(norm(r[i]))).map(i => head[i] + ': ' + norm(r[i])), ...asks.filter(i => /^(n|no|nope|y|yes|yep)[.!]?$/i.test(norm(r[i])) || /\p{L}{2}/u.test(norm(r[i])) && !NAY.test(norm(r[i])) && !sideCols.includes(i) && !sayCols.includes(i) && !logCols.includes(i)).map(i => head[i] + ': ' + norm(r[i])), ...sayCols.map(i => norm(r[i])).filter(c => !NAY.test(c) && /\p{L}{2}/u.test(c) && !/^yes$/i.test(c)), ...logCols.map(i => norm(r[i])).filter(c => /\p{L}{2}/u.test(c) && !/^(yes|no)$/i.test(c)), ...blankCols.map(i => norm(r[i])).filter(c => /\p{L}{2}/u.test(c)), ...netCols.filter(i => yesCols.includes(i) ? /^(y|yes|x|true|✓|✔)$/i.test(norm(r[i])) : /\s/.test(norm(r[i])) && OVER(undated(norm(r[i])))).map(i => head[i] + ': ' + norm(r[i]))])].join(' / ').slice(0, 240);
      if (no && isResult && !status && b === 'open') { b = 'lost'; out.blankOpen--; }
      if (num && last && last.num.toLowerCase() === num.toLowerCase()) {
        if (!client) client = last.client;
        if (map.status > -1 && !status && !(isResult && sentRaw)) { b = last.bucket; }
        if (!sentRaw) { sent = last.sent; age = last.age; }
        raw.push({ num, client, option: optCol > -1 ? norm(r[optCol]) : '', title: at(r, 'title'), key: status || last.key, total, sent, age, bucket: b, phone: at(r, 'phone') || last.phone, email: at(r, 'email') || last.email, first: last.first, jobno: at(r, 'jobno') || last.jobno, hold: hold || last.hold, note: note || last.note, agreed: yes || last.agreed, cont: !status && !sentRaw });
      } else raw.push({ num, client, option: optCol > -1 ? norm(r[optCol]) : '', title: at(r, 'title'), key, total, sent, age, bucket: b, phone: at(r, 'phone'), email: at(r, 'email'), first: lastCol > -1 ? norm(r[map.client]) : greet(r), jobno: at(r, 'jobno'), hold, note, agreed: yes, bare: !num && !status && !sentRaw });
    }
    /* A last row with no number, status or date that equals everything above it is a hand-made sum. */
    const end = raw[raw.length - 1];
    if (end && end.bare && raw.length > 1 && (map.sent > -1 || map.status > -1 || map.num > -1)) {
      const above = raw.slice(0, -1).reduce((a, q) => a + q.total, 0);
      if (Math.abs(above - end.total) < .01 && (raw.length > 2 || !end.client || /^(sub-?|grand )?(total|sum)\b/i.test(end.client))) { raw.pop(); out.skipped.totals++; }
    }
    /* A note on one row holds every quote of that customer. */
    raw.forEach(q => { q.hold = q.hold || heldNames.get(q.client.toLowerCase()) || ''; });
    /* Same number and customer: one quote. */
    const same = new Map();
    raw.forEach((q, i) => { const k = q.num ? q.num.toLowerCase() + '\u0001' + q.client.toLowerCase() : 'row' + i; same.has(k) ? same.get(k).push(q) : same.set(k, [q]); });
    for (const g of same.values()) {
      if (g.length === 1) { out.quotes.push(g[0]); continue; }
      const one = f => g.every(q => q[f] === g[0][f]);
      /* An option column says it outright: rows under one number are choices, not line items. */
      if (new Set(g.map(q => q.option).filter(Boolean)).size === g.length) { g.forEach(q => { q.choice = true; out.quotes.push(q); }); continue; }
      const newest = g.reduce((a, q) => (q.sent ?? -1) >= (a.sent ?? -1) ? q : a);
      if ((!one('total') && one('key') && one('sent')) || g.slice(1).every(q => q.cont)) {
        out.skipped.lines++;
        out.quotes.push(Object.assign({}, g[0], { total: g.reduce((a, q) => a + q.total, 0) }));
      } else {
        out.skipped.duplicates += g.length - 1;
        if (one('total') && one('key') && one('sent') && new Set(g.map(q => q.title)).size > 1 && newest.bucket === 'open') { out.sameLines.n++; out.sameLines.sum += g[0].total * (g.length - 1); }
        out.quotes.push(g.find(q => q.bucket === 'won') || choose(g, newest));
      }
    }
    out.quotes = out.quotes.filter(q => q.total > 0 || !++out.skipped.zero);
    /* Lettered, worded or bracketed revisions: keep the newest before looking at options. */
    const revs = new Map(), revOf = n => {
      let x = n.match(/^(.*\d(?:[-_ .]?[a-z])?)[-_ .\/]*rev(?:ision)?[-_ .]*([a-z])$/i) || n.match(/^(.*\d[-_ .]?[a-z])[-_ .\/]*(?:rev|r|v)[-_ .]?(\d{1,2})$/i) || n.match(/^(.*\d)\s*\((\d{1,2})\)$/);
      if (x) return [x[1], /\d/.test(x[2]) ? +x[2] : x[2].toLowerCase().charCodeAt(0) - 96];
      x = n.match(/^(.*\d)[-_ .\/]*(?:revised|updated)$/i); return x ? [x[1], 50] : [n, 0];
    };
    out.quotes.forEach((q, i) => { const [b, n] = revOf(q.num); q.r0 = n; const k = b ? b.toLowerCase() + '\u0001' + q.client.toLowerCase() : 'row' + i; revs.has(k) ? revs.get(k).push(q) : revs.set(k, [q]); });
    const gone = new Set();
    for (const g of revs.values()) if (g.length > 1 && g.some(q => q.r0)) {
      const keep = g.find(q => q.bucket === 'won') || g.reduce((a, q) => q.r0 >= a.r0 ? q : a);
      g.forEach(q => { if (q !== keep) { gone.add(q); out.skipped.revisions++; } });
    }
    out.quotes = out.quotes.filter(q => !gone.has(q));
    /* 1001-A / 1001-B are options, 1001-R1 is a revision: count one job once. */
    const fam = new Map(), PRE = /^(.*\d)[-.\/](\d{1,2})$/, by = new Map();
    out.quotes.forEach(q => { const x = q.num.match(PRE); if (x) by.set(x[1], (by.get(x[1]) || new Set()).add(q.client.toLowerCase())); });
    /* 2026-1 is a year and a number when several customers share 2026, or when it is the year the quote was sent. */
    const isYear = (p, q) => { const y = p.match(/(?:^|\D)((?:19|20)\d\d)$/); return !!y && (by.get(p).size > 1 || +y[1] === new Date(q.sent ?? opts.today).getUTCFullYear()); };
    out.quotes.forEach(q => {
      const x = q.num.match(PRE), numeric = x && !isYear(x[1], q) && x[1].replace(/\D/g, '').length > 2;
      const m = numeric ? x.slice(0, 2) : q.num.match(/^(.*\d)[-_ .\/]?(?:(rev|r|v)[-_ .]?(\d{1,2})|(?:opt(?:ion)?[-_ .]?)?([a-z])|opt(?:ion)?[-_ .]?(\d{1,2}))$/i);
      const k = q.num && (m ? m[1] : q.num).toLowerCase() + '\u0001' + q.client.toLowerCase();
      q.rev = m && m[2] ? +m[3] : 0; q.opt = !!(q.choice || (m && !m[2])); { const b = revOf(q.num)[0], y = b.match(/^(.*\d)[-_ .\/]?[a-z]$/i); q.fam = m ? m[1] : y ? y[1] : b; }
      if (k) fam.has(k) ? fam.get(k).push(q) : fam.set(k, [q]);
    });
    const drop = new Set(); out.openHigh = 0; out.optionRest = 0; out.wonOptions = { n: 0, sum: 0 };
    const settle = g => {
      if (g.length < 2) return;
      const open = g.filter(q => q.bucket === 'open'); if (!open.length) return;
      if (g.some(q => q.bucket === 'won')) {
        open.forEach(q => { drop.add(q); if (q.opt) { out.wonOptions.n++; out.wonOptions.sum += q.total; } else out.skipped.revisions++; });
        return;
      }
      if (!g.some(q => q.opt) && g.some(q => q.rev)) {
        const top = g.reduce((a, q) => q.rev >= a.rev ? q : a);
        if (top.bucket === 'lost') { open.forEach(q => drop.add(q)); out.skipped.revisions += open.length; return; }
      }
      if (open.length < 2) return;
      let keep;
      if (open.some(q => q.opt)) { keep = open.reduce((a, q) => q.total < a.total ? q : a); const high = Math.max(...open.map(q => q.high || q.total)); open.forEach(q => { if (q.high) { out.openHigh -= q.high - q.total; out.skipped.options--; } }); keep.high = high; out.openHigh += high - keep.total; out.skipped.options++; out.optionRest += open.reduce((a, q) => a + q.total, 0) - keep.total; }
      else { keep = open.reduce((a, q) => q.rev >= a.rev ? q : a); out.skipped.revisions += open.length - 1; }
      open.forEach(q => q !== keep && drop.add(q));
    };
    for (const g of fam.values()) settle(g);
    out.quotes = out.quotes.filter(q => !drop.has(q));
    /* Several estimates for one customer under one job number are usually good, better, best. */
    const jobs = new Map();
    out.quotes.forEach(q => { if (!/[1-9]/.test(q.jobno)) return; const k = q.jobno.toLowerCase() + '\u0001' + q.client.toLowerCase(); jobs.has(k) ? jobs.get(k).push(q) : jobs.set(k, [q]); });
    for (const g of jobs.values()) {
      if (g.length < 2) continue;
      /* The lowest number is the first one made, so its saved progress still fits when more are added. */
      const o = g.filter(q => q.bucket === 'open'), first = g.map(q => q.fam).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))[0], n = out.skipped.options, r = out.optionRest;
      g.forEach(q => { q.fam = first; });
      /* Another quote on this job was sold. The money stays counted with a warning, but nobody is chased for it. */
      if (o.length && g.some(q => q.bucket === 'won')) { o.forEach(q => { q.sold = true; out.soldJob.n++; out.soldJob.sum += q.total; }); continue; }
      if (o.length < 2) continue;
      o.forEach(q => { q.opt = true; }); settle(o); out.skipped.sameJob++; out.jobRest = (out.jobRest || 0) + out.optionRest - r; out.optionRest = r; out.skipped.options = Math.min(n, out.skipped.options);
    }
    out.quotes = out.quotes.filter(q => !drop.has(q));
    for (const q of out.quotes) if (q.bucket === 'open' && q.agreed && !q.sold) { q.sold = true; out.agreed.n++; out.agreed.sum += q.total; }
    /* No quote numbers: options and new prices are often extra rows for one customer. */
    out.unnumbered = { n: 0, sum: 0 };
    { const per = new Map(); for (const q of out.quotes) if (!q.num && q.client) { const k = q.client.toLowerCase(); per.has(k) ? per.get(k).push(q) : per.set(k, [q]); }
      for (const g of per.values()) {
        const won = g.filter(q => q.bucket === 'won' || q.bucket === 'lost');
        for (const q of g) if (q.bucket === 'open' && !q.sold && won.some(w => w.title.toLowerCase() === q.title.toLowerCase() && (w.sent === null || q.sent === null || w.sent >= q.sent))) { q.sold = true; out.soldJob.n++; out.soldJob.sum += q.total; }
        const o = g.filter(q => q.bucket === 'open' && !q.sold); if (o.length > 1) { out.unnumbered.n++; out.unnumbered.sum += o.reduce((a, q) => a + q.total, 0) - Math.min(...o.map(q => q.total)); }
      } }
    /* Sent again under a new number: once one is won or lost, the older one for the same job is finished too. */
    { const per = new Map(), k = q => q.client.toLowerCase() + '\u0001' + q.title.toLowerCase(); for (const q of out.quotes) if (q.num && q.client && q.title && /^(won|lost)$/.test(q.bucket)) per.set(k(q), Math.max(per.get(k(q)) ?? -Infinity, q.sent ?? Infinity));
      for (const q of out.quotes) if (q.num && q.bucket === 'open' && !q.sold && per.has(k(q)) && per.get(k(q)) >= (q.sent ?? -Infinity)) { q.sold = true; out.soldJob.n++; out.soldJob.sum += q.total; } }
    for (const q of out.quotes) {
      const k = q.key.toLowerCase(), e = st.get(k) || { key: q.key, bucket: q.bucket, n: 0, sum: 0 };
      e.n++; e.sum += q.total; st.set(k, e);
      if (q.bucket === 'skip') out.skipped.excluded++;
      if (q.bucket === 'unknown') { out.unknown.n++; out.unknown.sum += q.total; }
    }
    out.statuses = map.status > -1 ? [...st.values()].sort((a, b) => b.n - a.n) : [];
    const sum = l => l.reduce((a, q) => a + q.total, 0), pick = b => out.quotes.filter(q => q.bucket === b);
    const open = pick('open'), won = pick('won'), lost = pick('lost');
    out.open = { n: open.length, sum: sum(open) }; out.won = { n: won.length, sum: sum(won) }; out.lost = { n: lost.length, sum: sum(lost) };
    const decided = won.length + lost.length;
    out.decided = decided;
    out.rateUnsure = out.unknown.n > out.quotes.length * .1;
    out.beforeTax = map.total > -1 && /^net$|sub-?total|^((total|amount|price|quoted?|estimated?) ?)?\(?ex(cl\w*)?\.?\)?$|\b(ex|excl\w*|before|without|pre)\b.*(tax|gst|vat|hst)|pre-?tax/i.test(head[map.total] || '');
    out.winRate = map.status > -1 && decided >= 10 && lost.length && !out.rateUnsure ? won.length / decided : null;
    const A = [['Under a week', a => a !== null && a < 7], ['1 to 4 weeks', a => a >= 7 && a <= 30 && a !== null], ['1 to 3 months', a => a > 30 && a <= 90], ['Over 3 months', a => a > 90], ['No usable date', a => a === null]];
    out.ages = A.map(([label, f]) => { const l = open.filter(q => f(q.age)); return { label, n: l.length, sum: sum(l) }; });
    const w = a => a === null ? .5 : a < 3 ? .2 : a <= 30 ? 1 : a <= 90 ? .6 : .3;
    out.list = open.map(q => Object.assign({}, q, { rank: q.total * w(q.age) })).sort((a, b) => b.rank - a.rank || b.total - a.total);
    return out;
  }
  const api = { parseCSV, analyse, findHeader, money, moneyStyle, date, dateStyle, bucket, currencies };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WonBackCore = api;
})(typeof self !== 'undefined' ? self : this);
