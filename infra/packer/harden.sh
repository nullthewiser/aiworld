#!/bin/sh
# Runs once while the image is built.
set -eu
export DEBIAN_FRONTEND=noninteractive
cloud-init status --wait || true
apt-get update
apt-get upgrade -y
apt-get install -y docker.io unattended-upgrades fail2ban
systemctl enable docker fail2ban unattended-upgrades
# Keys only, and never as root with a password.
printf 'PasswordAuthentication no\nPermitRootLogin prohibit-password\nX11Forwarding no\n' > /etc/ssh/sshd_config.d/10-creature.conf
apt-get clean
cloud-init clean --logs
