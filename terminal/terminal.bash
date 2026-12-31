if [ "$TERM" != dumb ] && [ -r /usr/lib/git-core/git-sh-prompt ]; then
    . /usr/lib/git-core/git-sh-prompt
    GIT_PS1_SHOWDIRTYSTATE=1
    _prompt_violet() {
        local code=$? violet='\[\e[1;95m\]' blue='\[\e[94m\]' gray='\[\e[90m\]' red='\[\e[1;31m\]' reset='\[\e[0m\]'
        local arrow=$violet error=''
        [ $code -ne 0 ] && { arrow=$red; error=" $red✘ $code$reset"; }
        local host=''
        [ -n "$SSH_CONNECTION" ] && host="$gray\u@\h$reset "
        PS1="\[\e]0;\u@\h: \w\a\]\n$host$violet \w$reset$blue\$(__git_ps1 '   %s')$reset$error\n$arrow❯$reset "
    }
    PROMPT_COMMAND="_prompt_violet${PROMPT_COMMAND:+;$PROMPT_COMMAND}"
fi

if command -v fastfetch >/dev/null; then fastfetch; fi
