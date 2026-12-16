// Cada entrada: pergunta, opções, índice correto, explicação educativa.
const rows=[
[1,"Tailgating","Guardião do Acesso","🏰","#56ba8a",[
["Uma pessoa desconhecida pede para entrar contigo numa zona reservada.",["Deixar entrar","Pedir identificação na receção","Emprestar o cartão"],1,"Cada pessoa deve utilizar a sua própria autorização de acesso."],
["O cartão de acesso de um colega desapareceu. Qual é a melhor ação?",["Esperar alguns dias","Usar o cartão de outra pessoa","Comunicar a perda imediatamente"],2,"A comunicação permite desativar rapidamente a credencial perdida."],
["Uma porta de segurança fica aberta por conveniência. O que fazer?",["Fechá-la e comunicar a situação","Ignorar","Colocar um objeto para não fechar"],0,"Uma barreira física só funciona quando permanece protegida."]]],
[2,"Phishing","Detetor de Fraudes","🎣","#44b8c5",[
["Um e-mail do banco pede a tua palavra-passe com urgência.",["Clicar no link","Enviar os dados","Confirmar através dos canais oficiais"],2,"Pedidos urgentes de credenciais devem ser confirmados independentemente."],
["Uma mensagem parece vir de um docente, mas o remetente é estranho.",["Verificar por outro canal","Abrir todos os anexos","Responder com dados pessoais"],0,"O nome apresentado não garante a autenticidade do remetente."],
["Suspeitas que introduziste dados numa página fraudulenta.",["Não fazer nada","Alterar credenciais no serviço oficial e comunicar","Reutilizar a palavra-passe"],1,"Atuar depressa ajuda a limitar a utilização indevida da conta."]]],
[3,"Intrusão na Rede","Guardião da Rede","📡","#77a6ef",[
["Que medida ajuda a proteger uma rede Wi-Fi?",["WPA2/WPA3 e palavra-passe forte","Rede aberta","Partilhar credenciais publicamente"],0,"Encriptação e credenciais robustas ajudam a impedir acessos não autorizados."],
["Encontraste um dispositivo desconhecido na rede institucional.",["Tentar invadi-lo","Comunicar ao responsável pela rede","Ignorar sempre"],1,"A equipa autorizada deve investigar atividades anómalas."],
["Porque é útil atualizar os equipamentos de rede?",["Para remover as palavras-passe","Para aumentar o número de utilizadores","Para corrigir vulnerabilidades"],2,"Atualizações podem corrigir falhas exploráveis."]]],
[4,"Roubo de Informação","Protetor de Dados","🔐","#a1c66c",[
["Como proteges documentos confidenciais?",["Publicar numa pasta aberta","Limitar acessos e encriptar","Enviar para todos"],1,"O acesso deve limitar-se às pessoas que dele necessitam."],
["Precisas de partilhar um ficheiro com um colega específico.",["Criar ligação pública","Publicar nas redes sociais","Conceder acesso apenas ao destinatário"],2,"Permissões específicas reduzem exposições acidentais."],
["Qual é a finalidade de uma cópia de segurança?",["Recuperar informação após perda ou incidente","Substituir autenticação","Divulgar dados"],0,"Cópias de segurança testadas apoiam a recuperação."]]],
[5,"Clonagem de Cartão","Escudo Financeiro","💳","#e7ae65",[
["Detetas uma compra que não reconheces.",["Ignorar","Publicar os dados do cartão","Contactar o banco pelos canais oficiais"],2,"O banco pode investigar a transação e proteger o cartão."],
["Um terminal de pagamentos parece ter sido adulterado.",["Não utilizar e alertar o responsável","Introduzir o cartão para testar","Partilhar o PIN"],0,"Evita terminais suspeitos e informa a entidade responsável."],
["Qual é uma prática segura ao pagar online?",["Enviar o PIN por mensagem","Usar comerciantes e páginas de pagamento verificados","Guardar a foto do cartão num fórum"],1,"Verificar o comerciante ajuda a reduzir a exposição de dados."]]],
[6,"Deep Web","Explorador Digital","🌌","#a58be8",[
["O que caracteriza a Deep Web?",["Conteúdo não indexado por motores de pesquisa comuns","É sempre ilegal","É sinónimo de malware"],0,"Conteúdo privado, intranets e bases de dados são exemplos comuns."],
["A Dark Web é igual a toda a Deep Web?",["Sim","Não, é uma parte específica","Só quando há redes sociais"],1,"A Deep Web é um conceito mais amplo que a Dark Web."],
["Qual é a melhor atitude perante propostas ilegais online?",["Participar por curiosidade","Partilhar dados pessoais","Evitar e comunicar pelos canais adequados"],2,"A segurança e o respeito pela lei aplicam-se também online."]]],
[7,"Link Suspeito","Navegador Seguro","🔗","#e5c46b",[
["Recebes uma ligação inesperada.",["Abrir imediatamente","Verificar remetente e endereço","Reencaminhar"],1,"Verificar a origem ajuda a evitar páginas fraudulentas."],
["Um endereço imita uma marca conhecida, mas tem letras diferentes.",["Ignorar a diferença","Introduzir credenciais","Aceder pelo endereço oficial conhecido"],2,"Domínios semelhantes podem tentar enganar os utilizadores."],
["Uma página com HTTPS é sempre legítima?",["Não, HTTPS não prova a identidade comercial","Sim, sempre","Apenas no telemóvel"],0,"HTTPS protege a comunicação, mas não garante que o serviço seja honesto."]]],
[8,"Ficheiros Desconhecidos","Caçador de Malware","📦","#db886f",[
["Um desconhecido envia um ficheiro executável.",["Instalar","Desativar a proteção","Evitar abrir e confirmar a origem"],2,"Executáveis de origem desconhecida podem conter software malicioso."],
["De onde deves obter uma aplicação?",["De fonte oficial ou autorizada","De mensagens anónimas","De qualquer anúncio"],0,"Fontes verificadas reduzem o risco de aplicações adulteradas."],
["Um ficheiro inesperado pede para ativar macros.",["Ativar sempre","Não ativar e confirmar com o remetente","Desligar proteções"],1,"Macros não verificadas podem executar código indesejado."]]],
[9,"Controlo Remoto do PC","Guardião do Sistema","🖥️","#66c5b6",[
["Um suposto técnico pede controlo remoto sem aviso.",["Confirmar a identidade pelo canal oficial","Aceitar sem verificar","Desativar o antivírus"],0,"O acesso remoto deve ser autorizado e confirmado."],
["Terminou uma sessão de suporte remoto.",["Deixar acesso permanente","Encerrar a sessão e verificar permissões","Partilhar credenciais"],1,"Remover acessos desnecessários limita oportunidades de abuso."],
["Notas movimentos inesperados no teu computador.",["Ignorar","Enviar a palavra-passe a desconhecidos","Isolar prudentemente e contactar suporte autorizado"],2,"O suporte pode investigar o incidente em segurança."]]],
[10,"Roubo de Identidade","Sentinela da Identidade","👤","#d77caf",[
["Como reduzes o risco de acesso indevido às contas?",["Reutilizar palavras-passe","Usar credenciais únicas e MFA","Partilhar códigos MFA"],1,"Credenciais únicas e autenticação adicional ajudam a proteger contas."],
["Um contacto pede o código de verificação que acabaste de receber.",["Enviar o código","Publicar o código","Nunca partilhar o código"],2,"Códigos de autenticação são pessoais e não devem ser partilhados."],
["Descobres um perfil falso com a tua identidade.",["Denunciar na plataforma e guardar evidência","Publicar dados sensíveis","Ignorar sempre"],0,"Denunciar a falsificação ajuda a proteger outras pessoas."]]],
[11,"Fake News","Guardião da Verdade","📰","#91b7e0",[
["Antes de partilhar uma notícia, deves…",["Ler só o título","Confiar na imagem","Verificar fontes independentes e data"],2,"Fontes independentes e contexto ajudam a avaliar a credibilidade."],
["Uma fotografia viral parece antiga.",["Verificar a sua origem e contexto","Assumir que é atual","Partilhar sem verificar"],0,"Imagens reais podem ser reutilizadas com descrições enganadoras."],
["Uma publicação faz uma alegação extraordinária sem provas.",["Partilhar imediatamente","Procurar evidência fiável antes de acreditar","Confiar nos comentários"],1,"A popularidade de uma alegação não substitui provas."]]]
];
export const thematicIslands=rows.map(([id,name,badge,icon,color,qs])=>({id,name,badge,icon,color,questions:qs.map(([text,options,correct,explanation],i)=>({id:id+"-"+(i+1),text,options,correct,explanation}))}));
const finalRows=[
["Uma mensagem exige que envies um código MFA. O que fazes?",["Envio o código","Recuso e confirmo pelo canal oficial","Publico o código"],1,"Nunca partilhes códigos de autenticação."],
["Qual é a melhor combinação para proteger contas?",["Palavra-passe única e MFA","A mesma palavra-passe em todos os serviços","Apenas um nome de utilizador"],0,"Credenciais únicas e MFA limitam o risco de comprometimento."],
["Um colega desconhecido quer seguir-te para uma sala restrita.",["Deixo entrar","Empresto o cartão","Peço que valide o acesso na receção"],2,"Cada pessoa precisa de autorização individual."],
["Um ficheiro inesperado pede para executar macros.",["Não ativo e verifico a origem","Ativo imediatamente","Desligo o antivírus"],0,"Macros inesperadas podem executar código malicioso."],
["Como verificas uma notícia viral?",["Conto os gostos","Consulto fontes independentes e a data","Confio no título"],1,"É essencial verificar a evidência e o contexto."],
["Uma página usa HTTPS. O que significa?",["É garantidamente legítima","Não pode conter fraudes","A ligação é protegida, mas o site pode ser fraudulento"],2,"HTTPS não comprova a legitimidade de um serviço."],
["Que estratégia ajuda a recuperar dados após um incidente?",["Cópias de segurança testadas","Guardar tudo num único disco","Desativar atualizações"],0,"Uma cópia de segurança testada permite recuperar informação."],
["Notas uma compra desconhecida no cartão.",["Partilho o PIN","Contacto o banco pelos canais oficiais","Espero pelo próximo extrato"],1,"Comunicar rapidamente permite proteger o cartão."],
["Um suposto técnico solicita acesso remoto inesperado.",["Aceito","Envio as credenciais","Confirmo a identidade junto do suporte oficial"],2,"O acesso remoto só deve ser concedido a pessoal autorizado."],
["Detetas uma atividade suspeita na rede escolar. Qual é a melhor ação?",["Comunico à equipa responsável","Tento invadir o dispositivo","Ignoro a atividade"],0,"A equipa autorizada deve investigar incidentes."]
];
export const intro={id:0,name:"Porto de Partida",badge:"",icon:"⚓",color:"#79d9ff",questions:[]};
export const finalIsland={id:12,name:"Fortaleza Central",badge:"Mestre da Cibersegurança",icon:"🏆",color:"#ffca70",questions:finalRows.map(([text,options,correct,explanation],i)=>({id:"12-"+(i+1),text,options,correct,explanation}))};
export const islands=[...thematicIslands,finalIsland];
export const catalogue=[intro,...islands].map(({questions,...i})=>({...i,questionCount:questions.length}));
