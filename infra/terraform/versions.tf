terraform {
  required_version = ">= 1.9"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
  }

  # wartości są w backend.hcl (terraform init -backend-config=backend.hcl)
  backend "azurerm" {}
}

provider "azurerm" {
  features {}
  subscription_id = var.subscription_id

  # dostawców rejestrujemy ręcznie (az provider register) – subskrypcja studencka
  # nie pozwala zarejestrować całego domyślnego zestawu
  resource_provider_registrations = "none"
}
