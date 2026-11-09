# Ansible control node in a container (Ansible does not run natively on Windows)
FROM python:3.12-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssh-client \
 && rm -rf /var/lib/apt/lists/* \
 && pip install --no-cache-dir "ansible-core>=2.18,<2.19" \
 && mkdir -m 700 /root/.ssh

# explicit path: Ansible ignores ansible.cfg found in a world-writable working directory (bind mounts on Windows)
ENV ANSIBLE_CONFIG=/work/ansible.cfg
WORKDIR /work
