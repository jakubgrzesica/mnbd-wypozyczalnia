output "public_ip" {
  description = "Public IP address of the VM"
  value       = azurerm_public_ip.app.ip_address
}

output "fqdn" {
  description = "DNS name of the application"
  value       = azurerm_public_ip.app.fqdn
}

output "ssh_command" {
  description = "How to log in to the VM"
  value       = "ssh -i ~/.ssh/mnbd_azure ${var.admin_username}@${azurerm_public_ip.app.fqdn}"
}
