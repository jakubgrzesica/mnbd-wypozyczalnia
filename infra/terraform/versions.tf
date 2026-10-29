terraform {
  required_version = ">= 1.9"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
  }

  # values come from backend.hcl (terraform init -backend-config=backend.hcl)
  backend "azurerm" {}
}

provider "azurerm" {
  features {}
  subscription_id = var.subscription_id

  # providers are registered manually (az provider register) - the student subscription
  # does not allow registering the full default set
  resource_provider_registrations = "none"
}
