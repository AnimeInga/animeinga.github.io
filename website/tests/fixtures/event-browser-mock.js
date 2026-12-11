(() => {
  sessionStorage.removeItem('animeinga.aventureiro.accessToken');
  const originalFetch = window.fetch.bind(window);
  const features = Object.fromEntries(['ACCOUNTS','ADULT_PROFILE','SPONSOR_STANDS','QUESTS','REWARDS','RANKING','LIVE_TV','TALKS','TALK_REVIEWS','NPS','QUIZZES','LEADS','RAFFLE'].map((key) => [key, true]));
  const talk = {id:1,title:'Cultura pop no Brasil',speakerName:'Maria',speakerRole:'Pesquisadora',startsAt:'2026-12-12T15:00:00.000Z',endsAt:'2026-12-12T16:00:00.000Z',position:1};
  const quest = {id:1,code:'APRENDIZ-01',title:'Fusão de Dragon Ball Z',instructions:'Reproduza a pose com outra pessoa.',xpReward:5,levelId:1,rankPosition:1,proofLabel:'Foto',completionLimit:null,limitScope:'UNLIMITED',limitNotes:null,validationMode:'PHOTO',surprise:false,standName:'Geral',startsAt:null,endsAt:null,available:true,capacity:null,spotsLeft:null};
  const quiz = {id:1,title:'Quiz da Guilda',standId:10,standName:'Guilda',unlockMode:'PUBLIC',answerXp:5,correctXp:10,unlocked:true,questions:[{id:99,position:1,questionText:'Qual é a cor principal da Guilda?',options:[{id:'A',text:'Vermelho'},{id:'B',text:'Verde'},{id:'C',text:'Azul'},{id:'D',text:'Amarelo'}],selectedOptionId:null,correct:null}]};
  const reply = (data,status=200) => new Response(status===204?null:JSON.stringify({data}),{status,headers:{'Content-Type':'application/json'}});
  window.__rankingDisabled = false;
  window.__ageGroup = window.__ageGroup || 'ADULT';
  window.__force401 = false;
  window.__writeErrorStatus = null;
  window.__tvReads = 0;
  window.fetch = async (input,init={}) => {
    const url = String(input);
    if (!url.startsWith('https://eventosmaringa.kimi.place/')) return originalFetch(input,init);
    const path = new URL(url).pathname.replace('/api/public/v1/animeinga-2026','');
    const headers = new Headers(init.headers);
    if (path==='/config') return reply({slug:'animeinga-2026',name:'AnimeIngá 2026',features:{...features,RANKING:!window.__rankingDisabled}});
    if (path==='/tv') {
      window.__tvReads += 1;
      return reply({event:{slug:'animeinga-2026',name:'AnimeIngá 2026',location:'Maringá PR'},schedule:[talk],live:{mode:'STANDBY',message:null,currentTalk:null,nextTalk:talk},leaderboard:[],raffle:null});
    }
    if (path==='/stands') return reply([{id:1,code:'GUILDA',name:'Guilda'}]);
    if (path==='/ranking') {
      if (window.__rankingDisabled) return new Response(JSON.stringify({error:{code:'origin_not_allowed',message:'Recurso desativado.'}}),{status:403});
      return reply([{position:1,nickname:'Teste',totalXp:10,level:'Aprendiz',completedQuests:2}]);
    }
    if (path==='/raffle') return reply({prizes:[],winners:[]});
    if (path==='/quests') return reply([quest]);
    if (path==='/auth/login') return reply({accessToken:'token-valido',tokenType:'Bearer',expiresIn:28800});
    if (path==='/auth/logout') return reply(null,204);
    if (headers.get('Authorization')!=='Bearer token-valido' || window.__force401) return new Response(JSON.stringify({error:{code:'invalid_token',message:'Sessão expirada.'}}),{status:401});
    if (['POST','PUT'].includes(init.method) && window.__writeErrorStatus) {
      const status = window.__writeErrorStatus;
      return new Response(JSON.stringify({error:{code:status===409?'conflict':'too_many_attempts',message:status===409?'Já registrado.':'Muitas escritas.'}}),{status});
    }
    if (path==='/adventurer') return reply({publicCode:'AV-00001',nickname:'Maria',ageGroup:window.__ageGroup,totalXp:15,profileCompleted:false,contactConsent:false,currentLevel:{id:1,name:'Aprendiz',minXp:0}});
    if (path==='/adventurer/quests') return reply([]);
    if (path==='/adventurer/progress') return reply({totalXp:15,currentLevel:{id:1,name:'Aprendiz',minXp:0},nextLevel:{id:2,name:'Iniciante',minXp:30},rewards:[]});
    if (path==='/adventurer/content') return reply({talks:[{...talk,myReview:null}],nps:null,features:{talks:true,reviews:true,nps:true}});
    if (path==='/adventurer/quizzes') return reply([quiz]);
    if (path==='/adventurer/quizzes/answers') return reply({ok:true,correct:true,earnedXp:15});
    if (path==='/adventurer/talks/1/reviews') return reply({ok:true,earnedXp:50});
    if (path==='/adventurer/nps') return reply({ok:true,earnedXp:100});
    if (path==='/adventurer/profile') return reply({bio:'',favoriteThemes:'',contactEmail:'',profileCompleted:false});
    if (path==='/adventurer/contact-consent') return reply({ok:true,consent:JSON.parse(init.body).consent});
    if (path==='/adventurer/raffle') return reply({prizes:[],winners:[],myTickets:[{number:42,source:'XP'}],myWins:[]});
    return new Response(JSON.stringify({error:{code:'not_found',message:'Rota não encontrada.'}}),{status:404});
  };
})();
