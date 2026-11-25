# Ansible w kontenerze (na Windowsie Ansible nie działa natywnie)
FROM python:3.12-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssh-client \
 && rm -rf /var/lib/apt/lists/* \
 && pip install --no-cache-dir "ansible-core>=2.18,<2.19" \
 && mkdir -m 700 /root/.ssh

# ścieżka podana wprost: Ansible ignoruje ansible.cfg w katalogu z prawem zapisu dla wszystkich (tak wyglądają katalogi z Windowsa)
ENV ANSIBLE_CONFIG=/work/ansible.cfg
WORKDIR /work
