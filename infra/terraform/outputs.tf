output "public_ip" {
  description = "Publiczny adres IP maszyny"
  value       = azurerm_public_ip.app.ip_address
}

output "fqdn" {
  description = "Nazwa DNS aplikacji"
  value       = azurerm_public_ip.app.fqdn
}

output "ssh_command" {
  description = "Polecenie do zalogowania na maszynę"
  value       = "ssh -i ~/.ssh/mnbd_azure ${var.admin_username}@${azurerm_public_ip.app.fqdn}"
}
