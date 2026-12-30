# --- prompt violet (accordé au thème) ---
if [ "$TERM" != dumb ] && [ -r /usr/lib/git-core/git-sh-prompt ]; then
    . /usr/lib/git-core/git-sh-prompt
    GIT_PS1_SHOWDIRTYSTATE=1
    _prompt_violet() {
        local code=$? violet='\[\e[1;95m\]' bleu='\[\e[94m\]' gris='\[\e[90m\]' rouge='\[\e[1;31m\]' fin='\[\e[0m\]'
        local fleche=$violet erreur=''
        [ $code -ne 0 ] && { fleche=$rouge; erreur=" $rouge✘ $code$fin"; }
        local hote=''
        [ -n "$SSH_CONNECTION" ] && hote="$gris\u@\h$fin "
        PS1="\[\e]0;\u@\h: \w\a\]\n$hote$violet \w$fin$bleu\$(__git_ps1 '   %s')$fin$erreur\n$fleche❯$fin "
    }
    PROMPT_COMMAND="_prompt_violet${PROMPT_COMMAND:+;$PROMPT_COMMAND}"
fi

# résumé système avec le logo Ubuntu en dégradé à chaque terminal
fastfetch
