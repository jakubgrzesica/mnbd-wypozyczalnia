variable "subscription_id" {
  description = "Azure subscription ID"
  type        = string
}

variable "location" {
  description = "Azure region (Azure for Students allows only selected regions; swedencentral had no B2als_v2 capacity)"
  type        = string
  default     = "denmarkeast"
}

variable "prefix" {
  description = "Name prefix for all resources"
  type        = string
  default     = "mnbd"
}

variable "dns_label" {
  description = "DNS label of the public IP: <label>.<location>.cloudapp.azure.com"
  type        = string
  default     = "mnbd-wypozyczalnia"
}

variable "vm_size" {
  description = "VM size (2 vCPU, 4 GB RAM is enough for MongoDB + 3 Node services)"
  type        = string
  default     = "Standard_B2als_v2"
}

variable "admin_username" {
  description = "Administrator account on the VM (SSH key login only)"
  type        = string
  default     = "azureuser"
}

variable "ssh_source_cidrs" {
  description = "Addresses allowed to connect over SSH"
  type        = list(string)
  default     = ["0.0.0.0/0"]
}
