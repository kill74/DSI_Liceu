export const islands = [
[1,"Tailgating","Guardião do Acesso","Uma pessoa desconhecida pede para entrar contigo numa zona reservada. O que fazes?",["Deixo entrar","Peço que se identifique na receção","Empresto o cartão"],1],
[2,"Phishing","Detetor de Fraudes","Um e-mail do banco pede a tua palavra-passe. O que fazes?",["Clico no link","Envio a palavra-passe","Confirmo pelos canais oficiais"],2],
[3,"Intrusão na Rede","Guardião da Rede","Que medida ajuda a proteger uma rede Wi-Fi?",["Usar WPA2 ou WPA3 com palavra-passe forte","Desativar a encriptação","Partilhar a palavra-passe publicamente"],0],
[4,"Roubo de Informação","Protetor de Dados","Como proteges documentos confidenciais?",["Publico numa pasta aberta","Limito acessos e uso encriptação","Envio para todos os contactos"],1],
[5,"Clonagem de Cartão","Escudo Financeiro","Detetas uma compra que não reconheces. O que fazes?",["Ignoro","Partilho os detalhes do cartão","Contacto o banco pelos canais oficiais"],2],
[6,"Deep Web","Explorador Digital","O que caracteriza a Deep Web?",["Conteúdo não indexado por motores de pesquisa comuns","É sempre ilegal","É sinónimo de malware"],0],
[7,"Link Suspeito","Navegador Seguro","Recebes uma ligação inesperada. Qual a melhor ação?",["Abro de imediato","Verifico o remetente e o endereço","Partilho a ligação"],1],
[8,"Ficheiros Desconhecidos","Caçador de Malware","Um desconhecido envia um executável. O que fazes?",["Instalo","Desativo a proteção","Evito abrir e verifico a origem"],2],
[9,"Controlo Remoto do PC","Guardião do Sistema","Um suposto técnico pede controlo remoto sem aviso. O que fazes?",["Confirmo primeiro a identidade pelo canal oficial","Aceito sem verificar","Desativo o antivírus"],0],
[10,"Roubo de Identidade","Sentinela da Identidade","Como reduzes o risco de acesso indevido às contas?",["Reutilizo palavras-passe","Uso palavras-passe únicas e MFA","Partilho códigos de autenticação"],1],
[11,"Fake News","Guardião da Verdade","Antes de partilhar uma notícia, deves…",["Ler só o título","Confiar na imagem","Verificar fontes independentes e data"],2]
].map(([id,name,badge,question,options,correct])=>({id,name,badge,question,options,correct}));
