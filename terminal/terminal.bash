if [ "$TERM" != dumb ] && [ -r /usr/lib/git-core/git-sh-prompt ]; then
    . /usr/lib/git-core/git-sh-prompt
    GIT_PS1_SHOWDIRTYSTATE=1
    VIRTUAL_ENV_DISABLE_PROMPT=1
    PS0='${PS0:0:$((_violet_start = EPOCHSECONDS, 0))}'"${PS0:-}"
    _prompt_violet() {
        local code=$? violet='\[\e[1;95m\]' blue='\[\e[94m\]' gray='\[\e[90m\]' red='\[\e[1;31m\]' reset='\[\e[0m\]'
        local arrow=$violet error=''
        [ $code -ne 0 ] && { arrow=$red; error=" $red✘ $code$reset"; }
        local duration='' seconds=0
        [ -n "$_violet_start" ] && seconds=$((EPOCHSECONDS - _violet_start))
        unset _violet_start
        if [ $seconds -ge 3600 ]; then duration="$((seconds / 3600))h $((seconds % 3600 / 60))m"
        elif [ $seconds -ge 60 ]; then duration="$((seconds / 60))m $((seconds % 60))s"
        elif [ $seconds -ge 3 ]; then duration="${seconds}s"
        fi
        [ -n "$duration" ] && duration=" $gray󰔛 $duration$reset"
        local jobs_running=''
        [ -n "$(jobs -p)" ] && jobs_running=" $blue✦ \j$reset"
        local venv=''
        [ -n "$VIRTUAL_ENV" ] && venv=" $gray ${VIRTUAL_ENV##*/}$reset"
        local host=''
        [ -n "$SSH_CONNECTION" ] && host="$gray\u@\h$reset "
        PS1="\[\e]0;\u@\h: \w\a\]\n$host$violet \w$reset$blue\$(__git_ps1 '   %s')$reset$venv$jobs_running$duration$error\n$arrow❯$reset "
    }
    PROMPT_COMMAND="_prompt_violet${PROMPT_COMMAND:+;$PROMPT_COMMAND}"
fi

HISTSIZE=100000
HISTFILESIZE=200000
HISTCONTROL=ignoreboth:erasedups

export LS_COLORS="${LS_COLORS:+$LS_COLORS:}di=1;95:ln=96:ex=1;92:or=1;91"
export GREP_COLORS='ms=1;95'
export MANPAGER='less -R --use-color -Dd+M -Du+C'
export MANROFFOPT='-c'

if command -v eza >/dev/null; then
    alias ll='eza -al --icons=auto --group-directories-first --git'
    alias la='eza -a --icons=auto --group-directories-first'
    alias lt='eza --tree --level=2 --icons=auto'
fi
if command -v fzf >/dev/null; then eval "$(fzf --bash)"; fi
if command -v zoxide >/dev/null; then eval "$(zoxide init bash)"; fi

if command -v fastfetch >/dev/null; then fastfetch; fi
