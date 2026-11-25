variable "subscription_id" {
  description = "Identyfikator subskrypcji Azure"
  type        = string
}

variable "location" {
  description = "Region Azure (Azure for Students dopuszcza tylko wybrane; w swedencentral zabrakło maszyn B2als_v2)"
  type        = string
  default     = "denmarkeast"
}

variable "prefix" {
  description = "Przedrostek nazw wszystkich zasobów"
  type        = string
  default     = "mnbd"
}

variable "dns_label" {
  description = "Etykieta DNS publicznego IP: <etykieta>.<region>.cloudapp.azure.com"
  type        = string
  default     = "mnbd-wypozyczalnia"
}

variable "vm_size" {
  description = "Rozmiar maszyny (2 vCPU i 4 GB RAM wystarczą na MongoDB i 3 usługi Node)"
  type        = string
  default     = "Standard_B2als_v2"
}

variable "admin_username" {
  description = "Konto administratora maszyny (logowanie tylko kluczem SSH)"
  type        = string
  default     = "azureuser"
}

variable "ssh_source_cidrs" {
  description = "Adresy, z których można łączyć się przez SSH"
  type        = list(string)
  default     = ["0.0.0.0/0"]
}
